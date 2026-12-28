import { LOANS_PREFIX, emitLedgerChange, hasWindow, localIsoDate } from "./storage";

export interface InvestmentLoan {
  key: string;
  name: string;
  principal: number;
  start: string;
  rate: number;
  rateMonths: 1 | 12;
  interval: 1 | 12;
  compound: boolean;
}

export interface LoanPayout {
  key: string;
  date: string;
  cents: number;
}

export function loanDueDate(start: string, months: number): string {
  const [year, month, day] = start.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0));
  lastDay.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return lastDay.toISOString().slice(0, 10);
}

export function computeLoanSchedule(loan: InvestmentLoan, today = localIsoDate()) {
  const periodRate = ((loan.rate / 100) * loan.interval) / loan.rateMonths;
  let balance = loan.principal;
  let earned = 0;
  let months = loan.interval;
  let next = loanDueDate(loan.start, months);
  while (next <= today) {
    const interest = Math.round(balance * periodRate);
    earned += interest;
    if (loan.compound) balance += interest;
    if (!Number.isSafeInteger(balance) || !Number.isSafeInteger(earned)) return null;
    months += loan.interval;
    next = loanDueDate(loan.start, months);
  }
  return { balance, earned, next, installment: Math.round(balance * periodRate) };
}

export function readLoans(): { loan: InvestmentLoan; payouts: LoanPayout[] }[] {
  if (!hasWindow()) return [];
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(LOANS_PREFIX));
  const result: { loan: InvestmentLoan; payouts: LoanPayout[] }[] = [];
  for (const key of keys.filter((k) => !k.includes("/"))) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "null");
      if (!data) continue;
      const payouts: LoanPayout[] = keys
        .filter((k) => k.startsWith(`${key}/payout/`))
        .map((k) => {
          try {
            const p = JSON.parse(localStorage.getItem(k) || "null");
            return p ? { key: k, date: p.date, cents: p.cents } : null;
          } catch {
            return null;
          }
        })
        .filter((x): x is LoanPayout => Boolean(x))
        .sort((a, b) => b.date.localeCompare(a.date));
      result.push({ loan: { ...data, key }, payouts });
    } catch {}
  }
  return result;
}

export function saveLoan(loan: Omit<InvestmentLoan, "key">, existingKey?: string): string {
  const id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const key = existingKey || `${LOANS_PREFIX}${id}`;
  localStorage.setItem(key, JSON.stringify(loan));
  emitLedgerChange();
  return key;
}

export function deleteLoan(key: string): void {
  const keys = Object.keys(localStorage).filter((k) => k === key || k.startsWith(`${key}/payout/`));
  for (const k of keys) localStorage.removeItem(k);
  emitLedgerChange();
}

export function addLoanPayout(loanKey: string, date: string, cents: number): void {
  const id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(`${loanKey}/payout/${id}`, JSON.stringify({ date, cents }));
  emitLedgerChange();
}

export function deleteLoanPayout(payoutKey: string): void {
  localStorage.removeItem(payoutKey);
  emitLedgerChange();
}
