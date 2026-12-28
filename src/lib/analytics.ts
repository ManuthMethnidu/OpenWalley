import { recordStamp } from "./storage";
import type { DonutCategory } from "@/components/BudgetDonut";
import type { LedgerRecord } from "./types";

const DAY_MS = 86400000;

export function categoryBreakdown(records: LedgerRecord[], days = 0): DonutCategory[] {
  const cutoff = days > 0 ? Date.now() - days * DAY_MS : 0;
  const map = new Map<string, number>();
  for (const r of records) {
    if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
    if (cutoff && Date.parse(recordStamp(r)) < cutoff) continue;
    const name = r.label || r.category;
    map.set(name, (map.get(name) || 0) + Math.abs(r.cents) / 100);
  }
  const hues: Record<string, string> = {
    Food: "#3d7bff",
    Groceries: "#3d7bff",
    Travel: "#ffb224",
    Other: "#c86ff0",
  };
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, amount]) => ({ name, amount, hue: hues[name] }));
}

export function spendingSummary30d(records: LedgerRecord[]) {
  const cutoff = Date.now() - 30 * DAY_MS;
  let income = 0;
  let spent = 0;
  for (const r of records) {
    if (r.destination || r.category === "Opening") continue;
    if (Date.parse(recordStamp(r)) < cutoff) continue;
    if (r.cents > 0) income += r.cents;
    else spent += -r.cents;
  }
  const savingsRate = income > 0 ? Math.max(0, Math.min(1, (income - spent) / income)) : 0;
  const expenseRatio = income > 0 ? Math.max(0, Math.min(1, spent / income)) : spent > 0 ? 1 : 0;
  return { income, spent, savingsRate, expenseRatio };
}

export function categoryMoMDeltas(records: LedgerRecord[]) {
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  const currMap = new Map<string, number>();
  const prevMap = new Map<string, number>();
  for (const r of records) {
    if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
    const ym = recordStamp(r).slice(0, 7);
    const cat = r.label || r.category;
    if (ym === thisMonth) currMap.set(cat, (currMap.get(cat) || 0) + -r.cents);
    else if (ym === lastMonth) prevMap.set(cat, (prevMap.get(cat) || 0) + -r.cents);
  }
  const names = [...new Set([...currMap.keys(), ...prevMap.keys()])];
  return names
    .map((name) => {
      const current = currMap.get(name) || 0;
      const previous = prevMap.get(name) || 0;
      return { name, current, previous, delta: current - previous };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export interface BalancePoint {
  date: string;
  label: string;
  value: number;
}

export function balanceSeries(records: LedgerRecord[], days = 0): BalancePoint[] {
  const sorted = [...records]
    .filter((r) => !r.destination)
    .sort((a, b) => recordStamp(a).localeCompare(recordStamp(b)));
  if (!sorted.length) return [];
  const cutoff = days > 0 ? new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10) : "";
  let running = 0;
  const byDay = new Map<string, number>();
  for (const r of sorted) {
    running += r.cents;
    const d = recordStamp(r).slice(0, 10);
    byDay.set(d, running);
  }
  const points = [...byDay.entries()]
    .filter(([d]) => !cutoff || d >= cutoff)
    .map(([d, cents]) => ({
      date: d,
      label: new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      value: cents / 100,
    }));
  if (points.length === 1) {
    return [points[0], { ...points[0], label: "Current" }];
  }
  return points;
}
