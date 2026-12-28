import { localIsoDate, recordStamp } from "./storage";
import { nextPaymentDue } from "./planning";
import type { CollectionItem, LedgerRecord } from "./types";

/* ── Safe-to-Spend & Runway Calculator ────────────────────── */
export function computeSafeToSpend({
  totalBalanceCents,
  payments,
  currency,
  paydayDay = 1,
  today = localIsoDate(),
}: {
  totalBalanceCents: number;
  payments: CollectionItem[];
  currency: string;
  paydayDay?: number;
  today?: string;
}) {
  const now = new Date(`${today}T00:00:00Z`);
  let targetYear = now.getUTCFullYear();
  let targetMonth = now.getUTCMonth();
  const safeDay = Math.max(1, Math.min(28, Math.floor(Number(paydayDay) || 1)));
  if (now.getUTCDate() >= safeDay) {
    targetMonth += 1;
    if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
  }
  const nextPayday = new Date(Date.UTC(targetYear, targetMonth, safeDay));
  const nextPaydayIso = nextPayday.toISOString().slice(0, 10);
  const daysLeft = Math.max(1, Math.round((+nextPayday - +now) / 86400000));

  let upcomingBillsCents = 0;
  for (const p of payments) {
    const f = p.fields;
    if (!f || f.Type === "Income" || (f.Currency && f.Currency !== currency)) continue;
    const due = nextPaymentDue(f, today);
    if (due && due >= today && due <= nextPaydayIso) {
      upcomingBillsCents += Math.round((Number(f.Amount) || 0) * 100);
    }
  }

  const disposableCents = totalBalanceCents - upcomingBillsCents;
  const dailyAllowanceCents = Math.floor(disposableCents / daysLeft);
  const ratio =
    totalBalanceCents > 0
      ? Math.max(0, Math.min(1, disposableCents / totalBalanceCents))
      : 0;

  return {
    daysLeft,
    nextPaydayIso,
    upcomingBillsCents,
    disposableCents,
    dailyAllowanceCents,
    ratio,
  };
}

/* ── Duplicate & Subscription Detector ────────────────────── */
export interface DetectedSubscription {
  merchant: string;
  count: number;
  avgIntervalDays: number;
  latestCents: number;
  previousCents: number | null;
  priceIncreased: boolean;
  lastDate: string;
}

export function detectSubscriptions(records: LedgerRecord[]): DetectedSubscription[] {
  const cutoff = Date.now() - 120 * 86400000;
  const grouped = new Map<string, { title: string; date: string; ms: number; cents: number }[]>();

  for (const r of records) {
    if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
    const stamp = recordStamp(r).slice(0, 10);
    const ms = Date.parse(`${stamp}T00:00:00Z`);
    if (!Number.isFinite(ms) || ms < cutoff) continue;
    const key = (r.metadata?.Payee || r.title || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!key) continue;
    const list = grouped.get(key) || [];
    list.push({ title: r.metadata?.Payee || r.title, date: stamp, ms, cents: Math.abs(r.cents) });
    grouped.set(key, list);
  }

  const results: DetectedSubscription[] = [];
  for (const [, items] of grouped) {
    if (items.length < 2) continue;
    items.sort((a, b) => a.ms - b.ms);
    let totalGap = 0;
    let gaps = 0;
    for (let i = 1; i < items.length; i++) {
      const gap = Math.round((items[i].ms - items[i - 1].ms) / 86400000);
      if (gap >= 5 && gap <= 95) {
        totalGap += gap;
        gaps += 1;
      }
    }
    if (!gaps) continue;
    const avgIntervalDays = Math.round(totalGap / gaps);
    const latest = items[items.length - 1];
    const previous = items.length >= 2 ? items[items.length - 2] : null;
    results.push({
      merchant: latest.title,
      count: items.length,
      avgIntervalDays,
      latestCents: latest.cents,
      previousCents: previous ? previous.cents : null,
      priceIncreased: Boolean(previous && latest.cents > previous.cents),
      lastDate: latest.date,
    });
  }

  return results.sort((a, b) => b.latestCents - a.latestCents);
}

/* ── Smart Bank SMS / Notification Parser ─────────────────── */
export interface ParsedEntry {
  kind: "Expense" | "Income" | "Transfer";
  amount?: string;
  merchant?: string;
  category?: string;
  accountHint?: string;
  dateTime?: string;
  currency?: string;
}

const KEYWORD_CATS: [RegExp, string][] = [
  [/keells|cargills|glomark|arpico|spar|grocery|supermarket|mart|food city/i, "Groceries"],
  [/barista|starbucks|cafe|coffee|tea|bakery|kfc|mcdonald|pizza|uber eats|pickme food|restaurant|burger/i, "Restaurant, fast-food"],
  [/uber|pickme|train|bus|fuel|ceypetco|ioc|shed|parking|taxi|airline|flight/i, "Public transport"],
  [/dialog|mobitel|hutch|airtel|slt|fiber|internet|water|ceb|leco|electricity|bill/i, "Utilities"],
  [/netflix|spotify|youtube|apple|icloud|google|adobe|chatgpt|openai|github|vercel/i, "Subscriptions"],
  [/hospital|pharmacy|doctor|clinic|med|health|lab/i, "Health care"],
  [/salary|payroll|wage|dividend|refund|bonus/i, "Salary"],
];

export function guessCategory(text: string, kind: "Expense" | "Income" | "Transfer"): string {
  if (kind === "Transfer") return "Transfer";
  if (kind === "Income") return /refund/i.test(text) ? "Refund" : "Salary";
  for (const [re, cat] of KEYWORD_CATS) {
    if (re.test(text)) return cat;
  }
  return "Miscellaneous";
}

export function parseBankSms(raw: string): ParsedEntry {
  const text = raw.replace(/\s+/g, " ").trim();
  const isIncome = /\b(credited|received|deposited|salary|refund)\b/i.test(text) && !/\b(debited|paid|spent|purchase)\b/i.test(text);
  const isTransfer = /\b(transfer(?:red)?\s+to|fund\s+transfer)\b/i.test(text);
  const kind: "Expense" | "Income" | "Transfer" = isIncome ? "Income" : isTransfer ? "Transfer" : "Expense";

  // Supports LKR 1,450.00 | Rs. 1,450 | $24.50 | USD 12.99 | EUR 10
  const amtMatch =
    text.match(/\b(LKR|Rs\.?|USD|EUR|GBP|INR|AED|SGD|\$|£|€)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(LKR|USD|EUR|GBP|INR)\b/i);

  let amount = "";
  let currency: string | undefined;
  if (amtMatch) {
    const a = amtMatch[1];
    const b = amtMatch[2];
    if (/^[\d,.]+$/.test(a)) {
      amount = a.replace(/,/g, "");
      currency = b.toUpperCase();
    } else {
      amount = b.replace(/,/g, "");
      currency = /^rs/i.test(a) ? "LKR" : a === "$" ? "USD" : a === "£" ? "GBP" : a === "€" ? "EUR" : a.toUpperCase();
    }
  }

  const merchMatch = text.match(/\b(?:at|to|from|merchant[:\s]+)\s*([A-Za-z0-9&'.*\- ]{2,40}?)(?=\s+(?:on|via|using|bal|avl|ref|card|pos|at)\b|[.,;]|$)/i);
  const merchant = merchMatch?.[1]?.trim();

  let dateTime: string | undefined;
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const dmyMatch = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/);
  if (isoMatch) {
    dateTime = `${isoMatch[1]}T12:00`;
  } else if (dmyMatch) {
    const yr = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    const mo = dmyMatch[2].padStart(2, "0");
    const dy = dmyMatch[1].padStart(2, "0");
    dateTime = `${yr}-${mo}-${dy}T12:00`;
  }

  const accountHint = /\b(card|visa|mastercard|bank|acct?|a\/c|debit|credit)\b/i.test(text) ? "Bank" : /\bcash\b/i.test(text) ? "Cash" : undefined;

  return {
    kind,
    amount,
    merchant: merchant || text.slice(0, 40),
    category: guessCategory(`${merchant || ""} ${text}`, kind),
    accountHint,
    dateTime,
    currency,
  };
}

/* ── Voice Quick-Add Natural Text Parser ("coffee 650 cash") ─ */
export function parseVoiceEntry(transcript: string, accounts: string[]): ParsedEntry {
  const clean = transcript.replace(/,/g, "").trim();
  const isIncome = /\b(received|salary|earned|income|paid me|refund)\b/i.test(clean);
  const kind: "Expense" | "Income" = isIncome ? "Income" : "Expense";
  const numMatch = clean.match(/(\d+(?:\.\d{1,2})?)/);
  const amount = numMatch?.[1] || "";

  let accountHint: string | undefined;
  for (const acc of accounts) {
    if (new RegExp(`\\b${acc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(clean)) {
      accountHint = acc;
      break;
    }
  }
  const merchant = clean
    .replace(numMatch?.[0] || "", "")
    .replace(accountHint ? new RegExp(`\\b${accountHint}\\b`, "i") : /$^/, "")
    .replace(/\b(lkr|rs\.?|usd|eur|rupees|dollars|spent|paid|for|on|from|via|in|received|income)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  return {
    kind,
    amount,
    merchant: merchant ? merchant[0].toUpperCase() + merchant.slice(1) : undefined,
    category: guessCategory(merchant || clean, kind),
    accountHint,
  };
}

/* ── Receipt OCR Text Extractor ───────────────────────────── */
export function parseReceiptOcrText(text: string): ParsedEntry {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  let amount = "";
  const totalRegex = /(?:grand\s*total|net\s*total|amount\s*due|total\s*due|total)\D{0,16}([\d,]+[.,]\d{2})/i;
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(totalRegex);
    if (m) {
      amount = m[1].replace(/,(\d{2})$/, ".$1").replace(/,/g, "");
      break;
    }
  }
  if (!amount) {
    // Fallback: pick largest reasonable decimal currency figure.
    let best = 0;
    for (const m of text.matchAll(/\b(\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2})\b/g)) {
      const val = Number(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > best && val < 1e7) best = val;
    }
    if (best > 0) amount = best.toFixed(2);
  }

  let dateTime: string | undefined;
  const iso = text.match(/\b(20\d{2})[\/\-](\d{2})[\/\-](\d{2})\b/);
  const dmy = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})\b/);
  if (iso) dateTime = `${iso[1]}-${iso[2]}-${iso[3]}T12:00`;
  else if (dmy) {
    const yr = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    dateTime = `${yr}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}T12:00`;
  }

  const merchant = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/receipt|invoice|tax|vat|date|tel|phone/i.test(l))?.slice(0, 48);

  return {
    kind: "Expense",
    amount,
    merchant,
    category: guessCategory(`${merchant || ""} ${text.slice(0, 300)}`, "Expense"),
    dateTime,
  };
}

/* ── CSV Bank Template Normalizer ─────────────────────────── */
export const BANK_CSV_PRESETS = [
  { id: "openwalley", label: "OpenWalley CSV (default)" },
  { id: "commercial", label: "Commercial Bank (Sri Lanka)" },
  { id: "sampath", label: "Sampath Bank" },
  { id: "hnb", label: "HNB Digital" },
  { id: "revolut", label: "Revolut" },
  { id: "wise", label: "Wise" },
] as const;

export function normalizeBankCsv(text: string, preset: string): string {
  if (preset === "openwalley") return text;
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return text;
  const parseLine = (line: string) => {
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q;
      } else if (c === "," && !q) { out.push(cur.trim()); cur = ""; }
      else cur += c;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));

  const dateIdx = col("date", "completed", "started", "txn");
  const descIdx = col("description", "narration", "merchant", "reference", "details", "name");
  const amtIdx = col("amount");
  const debitIdx = col("debit", "withdrawal", "out");
  const creditIdx = col("credit", "deposit", "in");

  const esc = (v: string) => `"${String(v).replaceAll('"', '""')}"`;
  const rows: string[] = ["Name,Account,Category,Amount,Date"];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i]);
    const name = (descIdx >= 0 ? cells[descIdx] : cells[1]) || "Bank entry";
    const rawDate = (dateIdx >= 0 ? cells[dateIdx] : "").trim();
    const dmy = rawDate.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2}|\d{2})/);
    const ymd = rawDate.match(/^(20\d{2})[\/\-](\d{2})[\/\-](\d{2})/);
    const safeDate = ymd
      ? `${ymd[1]}-${ymd[2]}-${ymd[3]}`
      : dmy
        ? `${dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`
        : "";
    let amt = 0;
    if (debitIdx >= 0 || creditIdx >= 0) {
      const d = Number((cells[debitIdx] || "").replace(/[^0-9.\-]/g, "")) || 0;
      const c = Number((cells[creditIdx] || "").replace(/[^0-9.\-]/g, "")) || 0;
      amt = c > 0 ? c : -Math.abs(d);
    } else if (amtIdx >= 0) {
      amt = Number((cells[amtIdx] || "").replace(/[^0-9.\-]/g, "")) || 0;
    }
    if (!amt) continue;
    const cat = amt > 0 ? "Income" : "Other";
    rows.push([esc(name.slice(0, 64)), "Bank", cat, amt.toFixed(2), safeDate].join(","));
  }
  return rows.join("\n");
}
