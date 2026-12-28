import { hostedApi } from "./hosted-api";
import { convertCents, loadRates } from "./rates";
import {
  DRAFT_STORE_KEY,
  emitLedgerChange,
  hasWindow,
  loadPreferences,
  loadProfile,
  PREFERENCE_KEY,
  readLedger,
  SIGNED_OUT_KEY,
  SYNC_BASE_KEY,
  SYNC_EMAIL_KEY,
  SYNC_PREF_BASE_KEY,
  USAGE_CONSENT_KEY,
} from "./storage";
import type { LedgerRecord, SyncConflict, SyncResult } from "./types";

const choices = new Map<string, { id: string; local?: LedgerRecord; remote?: LedgerRecord; value?: LedgerRecord }>();
let running: Promise<SyncResult | undefined> | null = null;

const equal = (a: any, b: any): boolean =>
  a === b || (!!a && !!b && Object.keys({ ...a, ...b }).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k])));

const publicRow = ({ id, title, category, account, cents, dateTime, day, label, destination }: LedgerRecord): LedgerRecord =>
  JSON.parse(JSON.stringify({ id, title, category, account, cents, dateTime, day, label, destination }));

export function activeSyncEmail(): string | null {
  if (!hasWindow()) return null;
  return localStorage.getItem(SIGNED_OUT_KEY) ? null : localStorage.getItem(SYNC_EMAIL_KEY);
}

export function setSyncChoice(conflict: SyncConflict, value?: LedgerRecord): void {
  choices.set(conflict.id, { ...conflict, value });
}

export function clearSyncChoices(): void {
  choices.clear();
}

async function loadPairRates(from: string, to: string): Promise<Record<string, number>> {
  const snapshot = await loadRates({ allowPublic: true, pair: [from, to] });
  if (!(snapshot?.rates?.[from] > 0 && snapshot?.rates?.[to] > 0)) {
    throw new Error(`Could not load exchange rates to convert ${from} to ${to}.`);
  }
  return snapshot.rates;
}

async function exchange(): Promise<SyncResult | undefined> {
  const email = activeSyncEmail();
  if (!email) return undefined;
  const cloud = await hostedApi<{ revision: number; records: LedgerRecord[]; preferences?: { currency: string; accounts: string[] } }>(
    "pull",
    { email },
  );
  const localSnapshot = localStorage.getItem(DRAFT_STORE_KEY);
  const prefSnapshot = localStorage.getItem(PREFERENCE_KEY);
  const originals = new Map(readLedger().map((r) => [r.id, r]));
  const rawLocal = new Map([...originals].map(([id, r]) => [id, publicRow(r)]));
  const local = new Map([...rawLocal].map(([id, r]) => [id, { ...r }]));
  const base = new Map<string, LedgerRecord>(
    JSON.parse(localStorage.getItem(SYNC_BASE_KEY) || "[]").map((r: LedgerRecord) => [r.id, r]),
  );
  const remote = new Map<string, LedgerRecord>(cloud.records.map((r) => [r.id, r]));
  const prior = JSON.parse(localStorage.getItem(SYNC_PREF_BASE_KEY) || "null");
  const here = prefSnapshot ? JSON.parse(prefSnapshot) : null;
  const localCurrency: string | undefined = (here || (local.size || loadProfile() ? loadPreferences() : null))?.currency;
  const cloudCurrency: string | undefined = cloud.preferences?.currency;
  const localChangedCurrency = Boolean(prior && cloudCurrency && localCurrency && localCurrency !== prior.currency && prior.currency === cloudCurrency);
  const targetCurrency = localChangedCurrency ? localCurrency : cloudCurrency || localCurrency;
  let convertedFrom: string | null = null;

  if (cloudCurrency && localCurrency && cloudCurrency !== localCurrency) {
    if (localChangedCurrency) {
      if (remote.size || base.size) {
        const rates = await loadPairRates(cloudCurrency, localCurrency);
        for (const [id, r] of remote) remote.set(id, { ...r, cents: convertCents(r.cents, cloudCurrency, localCurrency, rates) });
        for (const [id, b] of base) base.set(id, { ...b, cents: convertCents(b.cents, cloudCurrency, localCurrency, rates) });
      }
    } else {
      const toConvert = [...local.entries()].filter(([id, r]) => !prior || !equal(r, base.get(id)));
      if (toConvert.length) {
        const rates = await loadPairRates(localCurrency, cloudCurrency);
        for (const [id, r] of toConvert) {
          const cents = convertCents(r.cents, localCurrency, cloudCurrency, rates);
          local.set(id, { ...r, cents });
          const orig = originals.get(id);
          if (orig) originals.set(id, { ...orig, cents });
        }
        convertedFrom = localCurrency;
      }
    }
  }

  const conflicts: SyncConflict[] = [];
  const merged: LedgerRecord[] = [];
  for (const id of new Set([...local.keys(), ...remote.keys()])) {
    const l = local.get(id);
    const r = remote.get(id);
    const b = base.get(id);
    let value: LedgerRecord | undefined;
    if (equal(l, r) || equal(r, b)) value = l;
    else if (equal(l, b)) value = r;
    else {
      const pick = choices.get(id);
      if (pick && equal(pick.local, l) && equal(pick.remote, r)) value = pick.value;
      else {
        conflicts.push({ id, local: l, remote: r });
        continue;
      }
    }
    if (value) merged.push(value);
  }
  if (conflicts.length) return { conflicts, currency: targetCurrency };

  let prefs = here || cloud.preferences || (loadProfile() ? loadPreferences() : undefined);
  if (cloud.preferences && (!prior || equal(here, prior))) {
    if (!prior && here?.accounts?.length) {
      const used = new Set([...local.values()].flatMap((r) => [r.account, r.destination].filter(Boolean) as string[]));
      prefs = {
        ...cloud.preferences,
        accounts: [...new Set([...cloud.preferences.accounts, ...here.accounts.filter((n: string) => used.has(n))])].slice(0, 100),
      };
    } else prefs = cloud.preferences;
  } else if (prior && cloud.preferences && here) {
    prefs = {
      currency: targetCurrency,
      accounts: [...new Set([...here.accounts, ...cloud.preferences.accounts])].filter(
        (n: string) => !prior.accounts.includes(n) || (here.accounts.includes(n) && cloud.preferences!.accounts.includes(n)),
      ),
    };
  }

  if (activeSyncEmail() !== email) return undefined;
  let revision = cloud.revision;
  if (
    merged.length !== remote.size ||
    merged.some((r) => !equal(r, remote.get(r.id))) ||
    (prefs && !equal(prefs, cloud.preferences))
  ) {
    const pushed = await hostedApi<{ revision: number }>("push", {
      email,
      revision,
      records: merged,
      preferences: prefs,
      usage: localStorage.getItem(USAGE_CONSENT_KEY) === "yes",
    });
    revision = pushed.revision;
  }
  if (activeSyncEmail() !== email) return undefined;

  localStorage.setItem(SYNC_BASE_KEY, JSON.stringify(merged));
  if (prefs) localStorage.setItem(SYNC_PREF_BASE_KEY, JSON.stringify(prefs));
  if (localStorage.getItem(DRAFT_STORE_KEY) !== localSnapshot || localStorage.getItem(PREFERENCE_KEY) !== prefSnapshot) {
    return undefined;
  }
  const changed = merged.length !== rawLocal.size || merged.some((r) => !equal(r, rawLocal.get(r.id)));
  if (changed) {
    localStorage.setItem(
      DRAFT_STORE_KEY,
      JSON.stringify(merged.map((r) => ({ ...r, metadata: originals.get(r.id)?.metadata || {} }))),
    );
  }
  const prefChanged = Boolean(prefs && !equal(prefs, here));
  if (prefChanged) localStorage.setItem(PREFERENCE_KEY, JSON.stringify(prefs));
  choices.clear();
  if (changed || prefChanged) emitLedgerChange();
  return { count: merged.length, conflicts: [], currency: prefs?.currency || targetCurrency || localCurrency, convertedFrom };
}

export function runLedgerSync(): Promise<SyncResult | undefined> {
  if (running) return running;
  const run = async (): Promise<SyncResult | undefined> =>
    hasWindow() && navigator.locks
      ? await navigator.locks.request("openwalley-sync", async () => await exchange())
      : await exchange();
  running = run().finally(() => {
    running = null;
  });
  return running;
}
