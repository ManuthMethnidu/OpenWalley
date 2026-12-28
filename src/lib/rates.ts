import { hostedApi } from "./hosted-api";
import { hasWindow, isSyncAvailable, RATES_KEY } from "./storage";
import type { ExchangeRatesSnapshot } from "./types";

const FEEDS = [
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json",
  "https://latest.currency-api.pages.dev/v1/currencies/usd.min.json",
];

let memory: ExchangeRatesSnapshot | null = null;

function freshEnough(s: ExchangeRatesSnapshot | null, pair?: [string, string] | null): boolean {
  if (!s?.rates?.USD || !s.date || !s.savedAt) return false;
  if (pair && !(s.rates[pair[0]] > 0 && s.rates[pair[1]] > 0)) return false;
  const age = Date.now() - s.savedAt;
  return age >= 0 && age < (s.stale ? 60000 : 600000);
}

export function readCachedRates(): ExchangeRatesSnapshot | null {
  if (!hasWindow()) return memory;
  try {
    const s = JSON.parse(localStorage.getItem(RATES_KEY) || "null");
    if (s?.rates?.USD) return s;
  } catch {}
  return memory?.rates?.USD ? memory : null;
}

function saveCache(snapshot: ExchangeRatesSnapshot): ExchangeRatesSnapshot {
  memory = { ...snapshot, savedAt: Date.now() };
  if (hasWindow()) {
    try {
      localStorage.setItem(RATES_KEY, JSON.stringify(memory));
    } catch {}
  }
  return memory;
}

async function fetchPublic(): Promise<ExchangeRatesSnapshot | null> {
  const supported = new Set(
    (typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : null) || [
      "USD",
      "LKR",
      "EUR",
      "GBP",
      "INR",
      "JPY",
      "AUD",
      "CAD",
    ],
  );
  for (const url of FEEDS) {
    try {
      const res = await fetch(url, { cache: "no-cache", signal: AbortSignal.timeout(5000) });
      if (!res.ok) continue;
      const { date, usd } = await res.json();
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date)) || Date.parse(date) > Date.now() + 86400000 || !usd) {
        continue;
      }
      const rates = Object.fromEntries(
        Object.entries(usd)
          .map(([k, v]) => [k.toUpperCase(), v as number] as const)
          .filter(([k, v]) => supported.has(k) && typeof v === "number" && Number.isFinite(v) && v > 0),
      );
      if (rates.USD === 1 && rates.LKR && rates.EUR && Object.keys(rates).length >= 100) {
        return { base: "USD", date, rates, stale: false };
      }
    } catch {}
  }
  return null;
}

export async function loadRates({
  force = false,
  allowPublic = true,
  pair = null,
}: { force?: boolean; allowPublic?: boolean; pair?: [string, string] | null } = {}): Promise<ExchangeRatesSnapshot | null> {
  const cached = readCachedRates();
  if (!force && freshEnough(cached, pair)) return { ...cached!, offline: false };
  if (isSyncAvailable()) {
    try {
      const fresh = await hostedApi<ExchangeRatesSnapshot>("rates");
      if (fresh?.rates?.USD && fresh.date && (!pair || (fresh.rates[pair[0]] > 0 && fresh.rates[pair[1]] > 0))) {
        return { ...saveCache(fresh), offline: false };
      }
    } catch {}
  }
  if (allowPublic) {
    const publicRates = await fetchPublic();
    if (publicRates && (!pair || (publicRates.rates[pair[0]] > 0 && publicRates.rates[pair[1]] > 0))) {
      return { ...saveCache(publicRates), offline: false };
    }
  }
  if (cached?.rates?.USD && (!pair || (cached.rates[pair[0]] > 0 && cached.rates[pair[1]] > 0))) {
    return { ...cached, offline: true };
  }
  return null;
}

export function convertCents(cents: number, from: string, to: string, rates: Record<string, number>): number {
  if (from === to) return cents;
  const factor = rates?.[to] / rates?.[from];
  if (!Number.isFinite(factor) || factor <= 0) {
    throw new Error(`No exchange rate available for ${from} to ${to}.`);
  }
  const result = Math.round(cents * factor);
  if (!Number.isSafeInteger(result)) throw new Error("Converted amount exceeds safe range.");
  return result;
}
