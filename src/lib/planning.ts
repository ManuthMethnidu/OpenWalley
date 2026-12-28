import { localIsoDate, recordStamp } from "./storage";
import type { CollectionItem, LedgerRecord } from "./types";

const DAY_MS = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function nextPaymentDue(fields: Record<string, any>, date = localIsoDate()): string | null {
  const start = fields?.["Start date"];
  if (!start || !Number.isFinite(Date.parse(start))) return null;
  if (fields.Frequency !== "Recurrent" || start >= date) return start;
  const interval = Math.max(1, Math.min(999, Math.floor(Number(fields.Every) || 1)));
  const repeat = fields.Repeat || fields.Recurrence || "Monthly";
  const from = new Date(start);
  const to = new Date(date);
  if (repeat !== "Monthly") {
    const step = interval * (repeat === "Weekly" ? 7 : 1) * DAY_MS;
    return iso(new Date(+from + Math.ceil((+to - +from) / step) * step));
  }
  const diff = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  const month = (offset: number) => {
    const target = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + offset + 1, 0));
    target.setUTCDate(Math.min(from.getUTCDate(), target.getUTCDate()));
    return iso(target);
  };
  const offset = Math.floor(diff / interval) * interval;
  return month(offset) >= date ? month(offset) : month(offset + interval);
}

export function exportPaymentIcs(item: CollectionItem): void {
  const f = item.fields;
  const start = String(f["Start date"] || localIsoDate()).replaceAll("-", "");
  const uid = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OpenWalley//Payment reminders//EN",
    "BEGIN:VEVENT",
    `UID:${uid}@openwalley`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${start}T090000`,
    "DURATION:PT15M",
    "SUMMARY:OpenWalley payment reminder",
  ];
  if (f.Frequency === "Recurrent") {
    const frequency = f.Repeat || f.Recurrence || "Monthly";
    const n = Number(start.slice(-2));
    const clamp =
      frequency === "Monthly" && n > 28
        ? `;BYMONTHDAY=${Array.from({ length: n - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`
        : "";
    lines.push(`RRULE:FREQ=${String(frequency).toUpperCase()};INTERVAL=${Number(f.Every) || 1}${clamp}`);
  }
  lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Check planned payment", "TRIGGER:PT0S", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }));
  a.download = "openwalley-reminder.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function evaluateBudget(fields: Record<string, any>, rows: LedgerRecord[], date = localIsoDate()) {
  const start = new Date(date);
  if (fields.Period === "Weekly") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  else if (fields.Period === "Yearly") start.setUTCMonth(0, 1);
  else start.setUTCDate(1);
  const first = iso(start);
  const limit = Math.round(Number(fields.Amount) * 100);
  const categories = String(fields.Categories || "All").split(/,\s*/);
  const labels = String(fields.Labels || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  let spent = 0;
  for (const r of rows) {
    const day = recordStamp(r).slice(0, 10);
    if (r.cents >= 0 || r.destination || r.category === "Opening" || day < first || day > date) continue;
    if (fields.Account && fields.Account !== "All accounts" && fields.Account !== r.account) continue;
    const alias = { Food: "Food & Drinks", Travel: "Transportation", Other: "Others" }[r.category as "Food" | "Travel" | "Other"];
    if (!categories.some((c) => ["All", alias, r.category, r.label, r.title].includes(c))) continue;
    const tags = String(r.metadata?.Labels || "").toLowerCase().split(/,\s*/);
    if (labels.length && !labels.some((l) => tags.includes(l))) continue;
    spent -= r.cents;
  }
  const end = new Date(start);
  if (fields.Period === "Weekly") end.setUTCDate(end.getUTCDate() + 7);
  else if (fields.Period === "Yearly") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  const elapsed = (Date.parse(date) - +start) / DAY_MS + 1;
  const forecast = Math.round((spent * ((+end - +start) / DAY_MS)) / Math.max(1, elapsed));
  const ratio = limit > 0 ? spent / limit : 0;
  const pct = Math.floor(ratio * 100);
  return { spent, limit, ratio, pct, forecast };
}
