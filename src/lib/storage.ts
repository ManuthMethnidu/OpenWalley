import type { DeviceProfile, LedgerPreferences, LedgerRecord, QuickLinksState, ScreenState } from "./types";

export const APP_VERSION = process.env.NEXT_PUBLIC_OW_VERSION || "2.3";
export const DRAFT_STORE_KEY = "openwalley-local-ledger-v1";
export const PROFILE_KEY = `${DRAFT_STORE_KEY}-profile`;
export const PREFERENCE_KEY = `${DRAFT_STORE_KEY}-preferences`;
export const SCREEN_STATE_KEY = "openwalley-screen-prototype-v1";
export const THEME_KEY = "openwalley-theme";
export const HIDE_AMOUNTS_KEY = "openwalley-hide-amounts";
export const SOUND_KEY = "openwalley-device-feedback-v1";
export const USAGE_CONSENT_KEY = "ow-usage-consent";
export const SYNC_EMAIL_KEY = "openwalley-sync-email";
export const SYNC_BASE_KEY = "openwalley-sync-base";
export const SYNC_PREF_BASE_KEY = `${SYNC_BASE_KEY}-preferences`;
export const SIGNED_OUT_KEY = "ow-signed-out";
export const SETUP_COMPLETE_KEY = "openwalley-setup-complete";
export const PROFILE_PENDING_KEY = `${PROFILE_KEY}-pending`;
export const LOCK_KEY = "ow-screen-lock-v1";
export const RATES_KEY = "ow-exchange-rates";
export const QUICK_LINKS_KEY = "openwalley-trial-quick-links-v1";
export const SEEN_LAUNCH_HANDOFF_KEY = "ow-seen-launch-handoff";
export const LOANS_PREFIX = "openwalley-local-ledger-v1-investment-loan-";
export const LEGACY_LOANS_PREFIX = "openwalley-investment-loans-v1";

export const hasWindow = () => typeof window !== "undefined";

export function isNativeCapacitor(): boolean {
  return hasWindow() && Boolean((window as any).Capacitor?.isNativePlatform?.());
}

export function isSyncAvailable(): boolean {
  if (!hasWindow()) return false;
  if (isNativeCapacitor()) return true;
  if (typeof (window as any).openWalleySyncAvailable === "boolean") {
    return (window as any).openWalleySyncAvailable;
  }
  return location.protocol === "https:" && location.hostname !== "localhost";
}

export function loadProfile(): DeviceProfile | null {
  if (!hasWindow()) return null;
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
  } catch {
    return null;
  }
}

export function saveProfile(profile: DeviceProfile): void {
  if (!hasWindow()) return;
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  localStorage.setItem(SETUP_COMPLETE_KEY, "1");
  localStorage.removeItem(PROFILE_PENDING_KEY);
  emitLedgerChange();
}

export function loadPreferences(): LedgerPreferences {
  if (!hasWindow()) return { currency: "LKR", accounts: ["Cash"] };
  try {
    const raw = JSON.parse(localStorage.getItem(PREFERENCE_KEY) || "null");
    if (raw && typeof raw.currency === "string" && Array.isArray(raw.accounts) && raw.accounts.length) {
      return raw;
    }
  } catch {}
  const profile = loadProfile();
  const rows = readLedger();
  const bankEnabled = Boolean(
    profile?.bank === true || rows.some((r) => r.account === "Bank" || r.destination === "Bank"),
  );
  return {
    currency: profile?.currency || "LKR",
    accounts: bankEnabled ? ["Cash", "Bank"] : ["Cash"],
  };
}

export function savePreferences(prefs: LedgerPreferences): void {
  if (!hasWindow()) return;
  localStorage.setItem(PREFERENCE_KEY, JSON.stringify(prefs));
  emitLedgerChange();
}

export function readLedger(): LedgerRecord[] {
  if (!hasWindow()) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_STORE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (r) =>
        r &&
        typeof r.title === "string" &&
        typeof r.account === "string" &&
        Number.isSafeInteger(r.cents) &&
        (r.category === "Opening" ||
          (r.cents > 0
            ? r.category === "Income"
            : ["Food", "Travel", "Other"].includes(r.category) ||
              (r.category === "Transfer" && typeof r.destination === "string" && r.destination !== r.account))),
    );
  } catch {
    return [];
  }
}

export function saveLedger(records: LedgerRecord[]): void {
  if (!hasWindow()) return;
  localStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(records));
  emitLedgerChange();
}

export function readScreenState(): ScreenState {
  if (!hasWindow()) return { forms: {}, collections: {}, items: {} };
  try {
    const parsed = JSON.parse(localStorage.getItem(SCREEN_STATE_KEY) || "{}");
    return {
      ...parsed,
      forms: parsed.forms || {},
      collections: parsed.collections || {},
      items: parsed.items || {},
    };
  } catch {
    return { forms: {}, collections: {}, items: {} };
  }
}

export function saveScreenState(next: ScreenState): void {
  if (!hasWindow()) return;
  localStorage.setItem(SCREEN_STATE_KEY, JSON.stringify(next));
  emitLedgerChange();
}

export function loadQuickLinks(): QuickLinksState {
  if (!hasWindow()) return { pins: [], recent: [], hidden: [], suggest: true };
  try {
    const data = JSON.parse(localStorage.getItem(QUICK_LINKS_KEY) || "{}");
    const ids = (xs: unknown) => (Array.isArray(xs) ? [...new Set(xs.filter((x): x is string => typeof x === "string"))] : []);
    return {
      pins: ids(data.pins).slice(0, 4),
      recent: ids(data.recent),
      hidden: ids(data.hidden),
      suggest: data.suggest !== false,
    };
  } catch {
    return { pins: [], recent: [], hidden: [], suggest: true };
  }
}

export function saveQuickLinks(next: QuickLinksState): void {
  if (!hasWindow()) return;
  localStorage.setItem(QUICK_LINKS_KEY, JSON.stringify(next));
  emitLedgerChange();
}

export function emitLedgerChange(): void {
  if (!hasWindow()) return;
  window.dispatchEvent(new Event("ledgerchange"));
}

export function localIsoDate(date = new Date()): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function localIsoDateTime(date = new Date()): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function recordStamp(record: LedgerRecord): string {
  if (record.dateTime) return record.dateTime.slice(0, 16);
  const d = String(record.day || 1).padStart(2, "0");
  return `2026-12-${d}T12:00`;
}

export function formatMoney(cents: number, currency?: string, masked = false): string {
  if (masked) return "****";
  const amount = Math.abs(cents) / 100;
  const formatted = amount.toLocaleString("en-GB", {
    minimumFractionDigits: Math.abs(cents) % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return currency ? `${formatted} ${currency}` : formatted;
}

export function formatBalance(cents: number, currency?: string, masked = false): string {
  if (masked) return "****";
  return `${cents < 0 ? "−" : ""}${formatMoney(cents, currency)}`;
}

export function formatSignedMoney(record: LedgerRecord, currency: string, masked = false): string {
  if (masked) return "****";
  const sign = record.destination ? "" : record.cents < 0 ? "−" : "+";
  return `${sign}${formatMoney(record.cents)} ${currency}`;
}

export function computeBalances(records: LedgerRecord[], accounts: string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const name of accounts) totals[name] = 0;
  for (const r of records) {
    totals[r.account] = (totals[r.account] || 0) + r.cents;
    if (r.category === "Transfer" && r.destination) {
      totals[r.destination] = (totals[r.destination] || 0) - r.cents;
    }
  }
  return totals;
}

export function newRecordId(): string {
  if (hasWindow() && crypto?.randomUUID) return crypto.randomUUID();
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function renameAccountEverywhere(oldName: string, newName: string): void {
  const trimmed = newName.trim();
  if (!trimmed || trimmed === oldName) return;
  const prefs = loadPreferences();
  const nextAccounts = [...new Set(prefs.accounts.map((a) => (a === oldName ? trimmed : a)))];
  savePreferences({ ...prefs, accounts: nextAccounts });

  const nextRecords = readLedger().map((r) => ({
    ...r,
    account: r.account === oldName ? trimmed : r.account,
    destination: r.destination === oldName ? trimmed : r.destination,
  }));
  saveLedger(nextRecords);

  const st = readScreenState();
  const collections = { ...(st.collections || {}) };
  for (const key of ["budgets", "debts", "payments", "accounts"]) {
    if (!Array.isArray(collections[key])) continue;
    collections[key] = collections[key].map((item) => ({
      ...item,
      title: key === "accounts" && item.title === oldName ? trimmed : item.title,
      fields: {
        ...item.fields,
        ...(item.fields?.Name === oldName && key === "accounts" ? { Name: trimmed } : {}),
        ...(item.fields?.Account === oldName ? { Account: trimmed } : {}),
      },
    }));
  }
  saveScreenState({ ...st, collections });
}

export function compareVersions(a: string, b: string): number {
  const pa = String(a).replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

export function playSaveSound(): void {
  if (!hasWindow()) return;
  try {
    const raw = JSON.parse(localStorage.getItem(SOUND_KEY) || "{}");
    if (raw.sound !== true) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {}
}

export function loadInsightsIfConsented(): void {
  if (!hasWindow()) return;
  try {
    if (localStorage.getItem(USAGE_CONSENT_KEY) !== "yes") return;
    if (document.querySelector("script[data-ow-insights]")) return;
    if (location.protocol === "https:" && !isNativeCapacitor() && location.hostname !== "localhost") {
      (window as any).va ||= function () {
        ((window as any).vaq ||= []).push(arguments);
      };
      const script = document.createElement("script");
      script.src = "/_vercel/insights/script.js";
      script.dataset.owInsights = "1";
      document.head.append(script);
    }
  } catch {}
}

export function clearLocalLedgerKeys(): void {
  if (!hasWindow()) return;
  const exact = [
    DRAFT_STORE_KEY,
    PROFILE_KEY,
    PREFERENCE_KEY,
    SCREEN_STATE_KEY,
    SETUP_COMPLETE_KEY,
    PROFILE_PENDING_KEY,
    SYNC_EMAIL_KEY,
    SYNC_BASE_KEY,
    SYNC_PREF_BASE_KEY,
    SIGNED_OUT_KEY,
    LOCK_KEY,
    HIDE_AMOUNTS_KEY,
    RATES_KEY,
    USAGE_CONSENT_KEY,
    QUICK_LINKS_KEY,
    SOUND_KEY,
  ];
  for (const k of exact) localStorage.removeItem(k);
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && (k.startsWith(LOANS_PREFIX) || k.startsWith(LEGACY_LOANS_PREFIX))) localStorage.removeItem(k);
  }
}
