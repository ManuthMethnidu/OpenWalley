"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Switch } from "@astryxdesign/core/Switch";
import { useAppState } from "@/components/AppProviders";
import { BklitBalanceChart } from "@/components/BklitBalanceChart";
import { BudgetDonut } from "@/components/BudgetDonut";
import { DailySpendingHeatmap } from "@/components/DailySpendingHeatmap";
import { FxHistorySparkline } from "@/components/FxHistorySparkline";
import { MonthlyCashFlow3D } from "@/components/MonthlyCashFlow3D";
import { ShareGraphModal } from "@/components/ShareGraphModal";
import { SpendingVelocityCard } from "@/components/SpendingVelocityCard";
import { StatGauge } from "@/components/StatGauge";
import { balanceSeries, categoryBreakdown, categoryMoMDeltas, spendingSummary30d } from "@/lib/analytics";
import { TAXONOMY } from "@/lib/categories";
import { addLoanPayout, computeLoanSchedule, deleteLoan, deleteLoanPayout, readLoans, saveLoan, type InvestmentLoan } from "@/lib/loans";
import { syncLocalPaymentReminders } from "@/lib/native-plugins";
import { evaluateBudget, exportPaymentIcs, nextPaymentDue } from "@/lib/planning";
import { convertCents, loadRates } from "@/lib/rates";
import type { ShareChartSpec, SummaryCardSpec } from "@/lib/share-card";
import { detectSubscriptions } from "@/lib/smart-ledger";
import {
  computeBalances,
  DRAFT_STORE_KEY,
  formatBalance,
  formatMoney,
  LOANS_PREFIX,
  localIsoDate,
  localIsoDateTime,
  PREFERENCE_KEY,
  readLedger,
  recordStamp,
  renameAccountEverywhere,
  saveLedger,
  savePreferences,
  saveScreenState,
  SCREEN_STATE_KEY,
} from "@/lib/storage";
import type { CollectionItem, ExchangeRatesSnapshot } from "@/lib/types";

const isOpening = (category: string, id?: string) => category === "Opening" && !id?.startsWith("adjust-");
const CURRENCY_CHOICES = ["LKR", "USD", "EUR", "GBP", "INR", "JPY", "AUD", "CAD", "SGD", "AED"];

function upsertCollectionItem(
  screenState: any,
  col: string,
  item: CollectionItem,
  oldTitle?: string,
) {
  const prev: CollectionItem[] = screenState.collections?.[col] || [];
  const next = oldTitle
    ? prev.map((x) => (x.title === oldTitle ? item : x))
    : prev.some((x) => x.title === item.title)
      ? prev.map((x) => (x.title === item.title ? item : x))
      : [...prev, item];
  saveScreenState({
    ...screenState,
    collections: { ...(screenState.collections || {}), [col]: next },
  });
}

function removeCollectionItem(screenState: any, col: string, title: string) {
  const prev: CollectionItem[] = screenState.collections?.[col] || [];
  saveScreenState({
    ...screenState,
    collections: { ...(screenState.collections || {}), [col]: prev.filter((x) => x.title !== title) },
  });
}

export function AccountsScreen({ initialDetail = false }: { initialDetail?: boolean }) {
  const { records, preferences, masked, refresh } = useAppState();
  const [selected, setSelected] = useState<string | null>(null);
  const [editorName, setEditorName] = useState<string | null | undefined>(undefined);
  const [formName, setFormName] = useState("");
  const [openingInput, setOpeningInput] = useState("0");
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustVal, setAdjustVal] = useState("");
  const [status, setStatus] = useState("");

  const balances = useMemo(() => computeBalances(records, preferences.accounts), [records, preferences.accounts]);

  useEffect(() => {
    if (initialDetail) {
      const remembered = sessionStorage.getItem("ow-account");
      setSelected(remembered && preferences.accounts.includes(remembered) ? remembered : preferences.accounts[0] || null);
    }
  }, [initialDetail, preferences.accounts]);

  const openEditor = (name: string | null) => {
    setEditorName(name);
    setFormName(name || "");
    const existingOpening = name
      ? records.filter((r) => r.account === name && isOpening(r.category, r.id)).reduce((s, r) => s + r.cents, 0)
      : 0;
    setOpeningInput((existingOpening / 100).toFixed(2));
    setStatus("");
  };

  if (editorName !== undefined) {
    return (
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          const n = formName.trim();
          const cents = Math.round(Number(openingInput) * 100);
          const renaming = Boolean(editorName && n !== editorName);
          if (!n || n === "All accounts" || n in Object.prototype || ((!editorName || renaming) && preferences.accounts.includes(n))) {
            setStatus("Enter a unique account name.");
            return;
          }
          if (!Number.isSafeInteger(cents) || Math.abs(cents) > 99999999999) {
            setStatus("Enter a valid opening balance.");
            return;
          }
          if (renaming && editorName) {
            renameAccountEverywhere(editorName, n);
            setSelected(n);
          } else if (!preferences.accounts.includes(n)) {
            if (preferences.accounts.length >= 100) {
              setStatus("This ledger supports 100 accounts.");
              return;
            }
            savePreferences({ ...preferences, accounts: [...preferences.accounts, n] });
          }
          const fresh = readLedger();
          const before = fresh.filter((r) => r.account === n && isOpening(r.category, r.id));
          const withoutOpening = fresh.filter((r) => r.account !== n || !isOpening(r.category, r.id));
          if (cents) {
            withoutOpening.unshift({
              id: before[0]?.id || `opening-${encodeURIComponent(n)}`,
              category: "Opening",
              account: n,
              title: "Opening balance",
              dateTime: before[0]?.dateTime || localIsoDateTime(),
              cents,
            });
          }
          saveLedger(withoutOpening);
          refresh();
          setEditorName(undefined);
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editorName ? `Edit ${editorName}` : "Add account"}</h2>
        <label className="ow-field">
          <span>Account name</span>
          <input className="ow-input" required maxLength={48} value={formName} onChange={(e) => setFormName(e.target.value)} />
        </label>
        <label className="ow-field">
          <span>Opening balance ({preferences.currency})</span>
          <input className="ow-input" type="number" step="0.01" inputMode="decimal" required value={openingInput} onChange={(e) => setOpeningInput(e.target.value)} />
        </label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="submit" className="ow-btn ow-btn-primary">Save</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setEditorName(undefined)}>Cancel</button>
        </div>
        {editorName && (
          <div className="ow-danger-divider" style={{ justifyContent: "flex-start" }}>
            <button
              type="button"
              className="ow-btn ow-btn-danger-link"
              onClick={() => {
                if (!confirm(`Delete ${editorName} from active accounts? Existing records stay in your history.`)) return;
                savePreferences({ ...preferences, accounts: preferences.accounts.filter((a) => a !== editorName) });
                setSelected(null);
                setEditorName(undefined);
                refresh();
              }}
            >
              Delete account
            </button>
          </div>
        )}
        {status && <p role="status" className="ow-muted" style={{ margin: 0 }}>{status}</p>}
      </form>
    );
  }

  if (selected && preferences.accounts.includes(selected)) {
    const accRecords = records.filter((r) => r.account === selected || r.destination === selected);
    const series = balanceSeries(accRecords, 30);
    const bal = balances[selected] || 0;
    return (
      <div style={{ display: "grid", gap: 18 }}>
        <section className="ow-surface-card" style={{ display: "grid", gap: 4 }}>
          <span className="ow-muted" style={{ fontSize: 13 }}>{selected} · Today</span>
          <strong className="ow-tabular" style={{ font: "650 32px/1.1 var(--heading)" }}>
            {masked ? "****" : formatBalance(bal, preferences.currency)}
          </strong>
        </section>

        {series.length > 0 && <BklitBalanceChart points={series} currency={preferences.currency} masked={masked} />}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            type="button"
            className="ow-btn ow-btn-primary"
            onClick={() => {
              setAdjustVal(masked ? "" : (bal / 100).toFixed(2));
              setAdjustOpen((v) => !v);
            }}
          >
            Adjust balance
          </button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => openEditor(selected)}>
            Edit / rename
          </button>
          <button
            type="button"
            className="ow-btn ow-btn-secondary"
            onClick={() => {
              if (!confirm(`Reset ${selected} balance to zero with an adjustment record?`)) return;
              const delta = -bal;
              if (delta) {
                const next = [
                  { id: `adjust-${crypto.randomUUID()}`, category: "Opening" as const, account: selected, title: "Balance adjustment", dateTime: localIsoDateTime(), cents: delta },
                  ...readLedger(),
                ];
                saveLedger(next);
                refresh();
              }
            }}
          >
            Reset to zero
          </button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setSelected(null)}>
            All accounts
          </button>
        </div>

        {adjustOpen && (
          <form
            className="ow-page-card"
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              const delta = Math.round(Number(adjustVal) * 100) - bal;
              if (!Number.isSafeInteger(delta)) return;
              if (delta) {
                saveLedger([
                  { id: `adjust-${crypto.randomUUID()}`, category: "Opening", account: selected, title: "Balance adjustment", dateTime: localIsoDateTime(), cents: delta },
                  ...readLedger(),
                ]);
                refresh();
              }
              setAdjustOpen(false);
            }}
          >
            <label className="ow-field">
              <span>New balance ({preferences.currency})</span>
              <input className="ow-input" type="number" step="0.01" inputMode="decimal" required value={adjustVal} onChange={(e) => setAdjustVal(e.target.value)} />
            </label>
            <button type="submit" className="ow-btn ow-btn-primary">Save adjustment</button>
          </form>
        )}

        <section style={{ borderTop: "1px solid var(--rule)" }}>
          <h2 style={{ font: "650 18px var(--heading)", margin: "14px 0 6px" }}>Recent records</h2>
          {accRecords.slice(0, 6).map((r) => (
            <div key={r.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--rule)", gap: 10 }}>
              <span>{r.title}</span>
              <strong className="ow-tabular">{masked ? "****" : formatBalance(r.destination === selected ? -r.cents : r.cents, preferences.currency)}</strong>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ borderTop: "1px solid var(--rule)" }}>
        {preferences.accounts.map((acc) => (
          <button
            key={acc}
            type="button"
            className="ow-menu-row"
            onClick={() => {
              sessionStorage.setItem("ow-account", acc);
              setSelected(acc);
            }}
          >
            <strong>{acc}</strong>
            <span className="ow-tabular ow-muted">{masked ? "****" : formatBalance(balances[acc] || 0, preferences.currency)}</span>
          </button>
        ))}
      </div>
      <button type="button" className="ow-btn ow-btn-primary" onClick={() => openEditor(null)}>
        Add account
      </button>
    </div>
  );
}

export function CurrenciesScreen() {
  const { preferences, screenState, refresh } = useAppState();
  const [snapshot, setSnapshot] = useState<ExchangeRatesSnapshot | null>(null);
  const [base, setBase] = useState(preferences.currency);
  const [target, setTarget] = useState(preferences.currency === "USD" ? "LKR" : "USD");
  const [amount, setAmount] = useState("1");
  const [switchTo, setSwitchTo] = useState(preferences.currency === "USD" ? "LKR" : "USD");
  const [status, setStatus] = useState("Loading exchange rates…");
  const [busy, setBusy] = useState(false);

  const fetchLatest = async (force = false) => {
    setBusy(true);
    setStatus("Loading exchange rates…");
    const snap = await loadRates({ force, allowPublic: true });
    setSnapshot(snap);
    setBusy(false);
    setStatus(snap ? `${snap.offline || snap.stale ? "Last known rates" : "Reference rates"} · ${snap.date}` : "Rates unavailable offline.");
  };

  useEffect(() => {
    void fetchLatest(false);
  }, []);

  const converted = useMemo(() => {
    const a = Number(amount);
    const r1 = snapshot?.rates?.[base];
    const r2 = snapshot?.rates?.[target];
    if (!r1 || !r2 || !Number.isFinite(a) || a < 0) return "";
    const out = (a * r2) / r1;
    if (out > 0 && out < 1) return out.toLocaleString("en", { maximumSignificantDigits: 4 });
    return out.toLocaleString("en", { maximumFractionDigits: 2 });
  }, [snapshot, base, target, amount]);

  const handleConvertLedger = () => {
    if (!snapshot?.rates?.[preferences.currency] || !snapshot?.rates?.[switchTo] || switchTo === preferences.currency) return;
    if (!confirm(`Convert all records, budgets, payments, and loans from ${preferences.currency} to ${switchTo}?`)) return;
    const rawLedger = localStorage.getItem(DRAFT_STORE_KEY);
    const rawPrefs = localStorage.getItem(PREFERENCE_KEY);
    const rawScreen = localStorage.getItem(SCREEN_STATE_KEY);
    const loanBackup: [string, string | null][] = [];
    try {
      const convertedRows = readLedger().map((r) => ({
        ...r,
        cents: convertCents(r.cents, preferences.currency, switchTo, snapshot.rates),
      }));
      const factor = snapshot.rates[switchTo] / snapshot.rates[preferences.currency];
      const nextCollections = { ...(screenState.collections || {}) };
      for (const col of ["budgets", "debts", "payments"]) {
        nextCollections[col] = (nextCollections[col] || []).map((item) => {
          if ((item.fields?.Currency || preferences.currency) !== preferences.currency) return item;
          const val = Number(item.fields?.Amount);
          return {
            ...item,
            fields: {
              ...item.fields,
              Amount: Number.isFinite(val) && val > 0 ? (Math.round(val * 100 * factor) / 100).toFixed(2) : item.fields?.Amount,
              Currency: switchTo,
            },
          };
        });
      }
      for (const k of Object.keys(localStorage).filter((x) => x.startsWith(LOANS_PREFIX))) {
        loanBackup.push([k, localStorage.getItem(k)]);
        try {
          const item = JSON.parse(localStorage.getItem(k) || "null");
          if (item && typeof item.principal === "number") item.principal = convertCents(item.principal, preferences.currency, switchTo, snapshot.rates);
          else if (item && typeof item.cents === "number") item.cents = convertCents(item.cents, preferences.currency, switchTo, snapshot.rates);
          localStorage.setItem(k, JSON.stringify(item));
        } catch {}
      }
      saveLedger(convertedRows);
      saveScreenState({ ...screenState, collections: nextCollections });
      savePreferences({ ...preferences, currency: switchTo });
      refresh();
      setStatus(`Converted ledger to ${switchTo}.`);
    } catch (err: any) {
      if (rawLedger !== null) localStorage.setItem(DRAFT_STORE_KEY, rawLedger);
      if (rawPrefs !== null) localStorage.setItem(PREFERENCE_KEY, rawPrefs);
      if (rawScreen !== null) localStorage.setItem(SCREEN_STATE_KEY, rawScreen);
      for (const [k, v] of loanBackup) {
        if (v !== null) localStorage.setItem(k, v);
      }
      setStatus(err?.message || "Conversion failed.");
    }
  };

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Currency converter</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label className="ow-field">
            <span>From</span>
            <select className="ow-select" value={base} onChange={(e) => setBase(e.target.value)}>
              {CURRENCY_CHOICES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="ow-field">
            <span>To</span>
            <select className="ow-select" value={target} onChange={(e) => setTarget(e.target.value)}>
              {CURRENCY_CHOICES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <label className="ow-field">
          <span>Amount</span>
          <input className="ow-input" type="number" step="any" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        {converted && (
          <div className="ow-surface-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="ow-muted">{amount} {base}</span>
            <strong className="ow-tabular" style={{ fontSize: 20 }}>{converted} {target}</strong>
          </div>
        )}
        <button type="button" className="ow-btn ow-btn-secondary" disabled={busy} onClick={() => fetchLatest(true)}>
          Refresh rates
        </button>
        <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>{status}</p>
      </section>

      <FxHistorySparkline base={base} target={target} />

      <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Change base currency</h2>
        <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
          Active currency: <strong>{preferences.currency}</strong>. Converting rewrites existing records and local plans safely.
        </p>
        <div style={{ display: "flex", gap: 10 }}>
          <select className="ow-select" value={switchTo} onChange={(e) => setSwitchTo(e.target.value)}>
            {CURRENCY_CHOICES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button
            type="button"
            className="ow-btn ow-btn-primary"
            disabled={!snapshot?.rates?.[switchTo] || switchTo === preferences.currency}
            onClick={handleConvertLedger}
          >
            Convert
          </button>
        </div>
      </section>
    </div>
  );
}

export function BudgetsScreen() {
  const { records, preferences, screenState, masked, refresh } = useAppState();
  const budgets = screenState.collections?.budgets || [];
  const [editing, setEditing] = useState<CollectionItem | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState("Monthly");
  const [account, setAccount] = useState("All accounts");
  const [categories, setCategories] = useState("All");
  const [labels, setLabels] = useState("");
  const [alert80, setAlert80] = useState(true);
  const [trending, setTrending] = useState(true);

  const openEditor = (item: CollectionItem | null) => {
    setEditing(item);
    setName(item?.title || "");
    setAmount(String(item?.fields?.Amount || ""));
    setPeriod(item?.fields?.Period || "Monthly");
    setAccount(item?.fields?.Account || "All accounts");
    setCategories(item?.fields?.Categories || "All");
    setLabels(item?.fields?.Labels || "");
    setAlert80(item?.fields?.["Alert at 80%"] !== false);
    setTrending(item?.fields?.["Trending over"] !== false);
  };

  if (editing !== undefined) {
    return (
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          if (!name.trim() || !Number.isFinite(num) || num <= 0) return;
          upsertCollectionItem(
            screenState,
            "budgets",
            {
              title: name.trim(),
              fields: {
                Name: name.trim(),
                Period: period,
                Amount: num.toFixed(2),
                Currency: preferences.currency,
                Account: account,
                Categories: categories.trim() || "All",
                Labels: labels.trim(),
                "Alert at 80%": alert80,
                "Trending over": trending,
                "Over budget": true,
              },
            },
            editing?.title,
          );
          refresh();
          setEditing(undefined);
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editing ? "Edit budget" : "New budget"}</h2>
        <label className="ow-field">
          <span>Name</span>
          <input className="ow-input" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="ow-field">
          <span>Amount ({preferences.currency})</span>
          <input className="ow-input" type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <SegmentedControl label="Period" value={period} onChange={setPeriod}>
          <SegmentedControlItem value="Weekly" label="Weekly" />
          <SegmentedControlItem value="Monthly" label="Monthly" />
          <SegmentedControlItem value="Yearly" label="Yearly" />
        </SegmentedControl>
        <details className="ow-details">
          <summary>More options (4)</summary>
          <div style={{ display: "grid", gap: 12, paddingBlock: 12 }}>
            <label className="ow-field">
              <span>Account</span>
              <select className="ow-select" value={account} onChange={(e) => setAccount(e.target.value)}>
                <option>All accounts</option>
                {preferences.accounts.map((a) => <option key={a}>{a}</option>)}
              </select>
            </label>
            <label className="ow-field">
              <span>Categories (comma-separated or All)</span>
              <input className="ow-input" value={categories} onChange={(e) => setCategories(e.target.value)} />
            </label>
            <label className="ow-field">
              <span>Labels</span>
              <input className="ow-input" value={labels} onChange={(e) => setLabels(e.target.value)} />
            </label>
            <Switch label="Alert at 80%" value={alert80} onChange={setAlert80} />
            <Switch label="Trending over alert" value={trending} onChange={setTrending} />
          </div>
        </details>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="ow-btn ow-btn-primary">Save budget</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setEditing(undefined)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {!budgets.length ? (
        <section className="ow-surface-card" style={{ display: "grid", gap: 6 }}>
          <strong style={{ fontSize: 18 }}>Plan your spending</strong>
          <p className="ow-muted" style={{ margin: 0 }}>Set a category budget and follow it through the month.</p>
        </section>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {budgets.map((b) => {
            const ev = evaluateBudget(b.fields, records);
            return (
              <div key={b.title} className="ow-page-card" style={{ display: "grid", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                    <strong style={{ fontSize: 18, overflowWrap: "anywhere" }}>{b.title}</strong>
                    <div className="ow-muted" style={{ fontSize: 13 }}>
                      {b.fields.Period || "Monthly"} · {masked ? "****" : `${formatMoney(ev.spent)} of ${formatMoney(ev.limit)} ${preferences.currency}`}
                    </div>
                  </div>
                  <div style={{ width: 112 }}>
                    <StatGauge ratio={Math.min(1, ev.ratio)} valueText={`${ev.pct}%`} label="Used" caption={ev.ratio >= 1 ? "Over" : "Active"} />
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <button type="button" className="ow-btn ow-btn-secondary" onClick={() => openEditor(b)}>Edit</button>
                  <button
                    type="button"
                    className="ow-btn ow-btn-danger-link"
                    onClick={() => {
                      if (!confirm(`Delete budget "${b.title}"?`)) return;
                      removeCollectionItem(screenState, "budgets", b.title);
                      refresh();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <button type="button" className="ow-btn ow-btn-primary" onClick={() => openEditor(null)}>
        Create budget
      </button>
    </div>
  );
}

export function PaymentsScreen() {
  const { preferences, screenState, masked, refresh } = useAppState();
  const payments = screenState.collections?.payments || [];
  const [editing, setEditing] = useState<CollectionItem | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [type, setType] = useState("Expense");
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState(preferences.accounts[0] || "Cash");
  const [startDate, setStartDate] = useState(localIsoDate());
  const [frequency, setFrequency] = useState("Recurrent");
  const [repeat, setRepeat] = useState("Monthly");
  const [every, setEvery] = useState("1");
  const [notify, setNotify] = useState(true);
  const [syncNote, setSyncNote] = useState("");

  const openEditor = (item: CollectionItem | null) => {
    setEditing(item);
    setName(item?.title || "");
    setType(item?.fields?.Type || "Expense");
    setAmount(String(item?.fields?.Amount || ""));
    setAccount(item?.fields?.Account || preferences.accounts[0] || "Cash");
    setStartDate(item?.fields?.["Start date"] || localIsoDate());
    setFrequency(item?.fields?.Frequency || "Recurrent");
    setRepeat(item?.fields?.Repeat || "Monthly");
    setEvery(String(item?.fields?.Every || "1"));
    setNotify(item?.fields?.["Notify me"] !== false);
  };

  if (editing !== undefined) {
    return (
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          const num = Number(amount);
          const interval = Math.max(1, Math.min(999, Math.floor(Number(every) || 1)));
          if (!name.trim() || !Number.isFinite(num) || num <= 0) return;
          upsertCollectionItem(
            screenState,
            "payments",
            {
              title: name.trim(),
              fields: {
                Name: name.trim(),
                Type: type,
                Amount: num.toFixed(2),
                Currency: preferences.currency,
                Account: account,
                "Start date": startDate,
                Frequency: frequency,
                Repeat: repeat,
                Every: String(interval),
                "Notify me": notify,
              },
            },
            editing?.title,
          );
          refresh();
          setEditing(undefined);
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editing ? "Edit planned payment" : "Add planned payment"}</h2>
        <SegmentedControl label="Type" value={type} onChange={setType}>
          <SegmentedControlItem value="Expense" label="Expense" />
          <SegmentedControlItem value="Income" label="Income" />
        </SegmentedControl>
        <label className="ow-field"><span>Name</span><input className="ow-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="ow-field"><span>Amount ({preferences.currency})</span><input className="ow-input" type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="ow-field"><span>Start date</span><input className="ow-input" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <details className="ow-details">
          <summary>Schedule &amp; options (4)</summary>
          <div style={{ display: "grid", gap: 12, paddingBlock: 12 }}>
            <label className="ow-field">
              <span>Account</span>
              <select className="ow-select" value={account} onChange={(e) => setAccount(e.target.value)}>
                {preferences.accounts.map((a) => <option key={a}>{a}</option>)}
              </select>
            </label>
            <SegmentedControl label="Frequency" value={frequency} onChange={setFrequency}>
              <SegmentedControlItem value="One-time" label="One-time" />
              <SegmentedControlItem value="Recurrent" label="Recurrent" />
            </SegmentedControl>
            {frequency === "Recurrent" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label className="ow-field">
                  <span>Repeat</span>
                  <select className="ow-select" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                    <option>Daily</option><option>Weekly</option><option>Monthly</option>
                  </select>
                </label>
                <label className="ow-field">
                  <span>Every</span>
                  <input className="ow-input" type="number" min="1" max="999" value={every} onChange={(e) => setEvery(e.target.value)} />
                </label>
              </div>
            )}
            <Switch label="Notify me" value={notify} onChange={setNotify} />
          </div>
        </details>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="ow-btn ow-btn-primary">Save payment</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setEditing(undefined)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {!payments.length ? (
        <section className="ow-surface-card"><strong style={{ fontSize: 18 }}>Plan a payment</strong></section>
      ) : (
        payments.map((p) => {
          const due = nextPaymentDue(p.fields);
          return (
            <div key={p.title} className="ow-page-card" style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 16 }}>{p.title}</strong>
                  <div className="ow-muted" style={{ fontSize: 13 }}>Next due: {due || "—"} · {p.fields.Frequency}</div>
                </div>
                <strong className="ow-tabular">{masked ? "****" : `${p.fields.Amount} ${p.fields.Currency || preferences.currency}`}</strong>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={() => exportPaymentIcs(p)}>Download .ics</button>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={() => openEditor(p)}>Edit</button>
                <button
                  type="button"
                  className="ow-btn ow-btn-danger-link"
                  onClick={() => {
                    if (!confirm(`Delete "${p.title}"?`)) return;
                    removeCollectionItem(screenState, "payments", p.title);
                    refresh();
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="ow-btn ow-btn-primary" onClick={() => openEditor(null)}>Add planned payment</button>
        {payments.length > 0 && (
          <button
            type="button"
            className="ow-btn ow-btn-secondary"
            onClick={async () => {
              const count = await syncLocalPaymentReminders(payments);
              setSyncNote(count ? `Scheduled ${count} native reminder${count === 1 ? "" : "s"}.` : "Native reminders require the installed mobile app (use Download .ics on web).");
            }}
          >
            Sync OS reminders
          </button>
        )}
      </div>
      {syncNote && <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>{syncNote}</p>}
    </div>
  );
}

function BarList({
  title,
  items,
  currency,
  masked,
  emptyText,
}: {
  title: string;
  items: [string, number][];
  currency: string;
  masked: boolean;
  emptyText: string;
}) {
  const max = Math.max(1, ...items.map(([, v]) => Math.abs(v)));
  return (
    <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>{title}</h2>
      {!items.length ? (
        <p className="ow-muted" style={{ margin: 0, fontSize: 14 }}>{emptyText}</p>
      ) : (
        items.map(([label, cents]) => {
          const width = `${Math.max(4, Math.round((Math.abs(cents) / max) * 100))}%`;
          return (
            <div key={label} style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 }}>
                <span>{label}</span>
                <strong className="ow-tabular">
                  {masked ? "****" : `${cents < 0 ? "−" : ""}${formatMoney(Math.abs(cents), currency)}`}
                </strong>
              </div>
              <div style={{ height: 8, borderRadius: 99, background: "var(--surface)", overflow: "hidden" }}>
                <div style={{ width, height: "100%", borderRadius: 99, background: "var(--ink)" }} />
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}

export function StatisticsScreen({ initialTab = "Spending" }: { initialTab?: string }) {
  const { records, preferences, screenState, masked } = useAppState();
  const [tab, setTab] = useState(initialTab);
  const [period, setPeriod] = useState(30);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareChart, setShareChart] = useState<"donut" | "heatmap" | "bars3d" | "area">("donut");
  const [snapshots, setSnapshots] = useState<{ date: string; cents: number; currency: string }[]>([]);

  useEffect(() => setTab(initialTab), [initialTab]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ow-net-worth-snapshots-v1") || "[]");
      if (Array.isArray(saved)) setSnapshots(saved);
    } catch {}
  }, []);

  const persistSnapshots = (next: { date: string; cents: number; currency: string }[]) => {
    setSnapshots(next);
    try {
      localStorage.setItem("ow-net-worth-snapshots-v1", JSON.stringify(next));
    } catch {}
  };

  const subscriptions = useMemo(() => detectSubscriptions(records), [records]);

  const cats = useMemo(() => categoryBreakdown(records, period), [records, period]);
  const summary = useMemo(() => {
    const cutoff = period > 0 ? Date.now() - period * 86400000 : 0;
    let income = 0;
    let spent = 0;
    for (const r of records) {
      if (r.destination || r.category === "Opening") continue;
      if (cutoff && Date.parse(r.dateTime || `2026-12-${String(r.day || 1).padStart(2, "0")}`) < cutoff) continue;
      if (r.cents > 0) income += r.cents;
      else spent += -r.cents;
    }
    const savingsRate = income > 0 ? Math.max(0, Math.min(1, (income - spent) / income)) : 0;
    const expenseRatio = income > 0 ? Math.max(0, Math.min(1, spent / income)) : spent > 0 ? 1 : 0;
    return { income, spent, net: income - spent, savingsRate, expenseRatio };
  }, [records, period]);
  const deltas = useMemo(() => categoryMoMDeltas(records), [records]);
  const series = useMemo(() => balanceSeries(records, period), [records, period]);
  const balances = useMemo(() => computeBalances(records, preferences.accounts), [records, preferences.accounts]);
  const accountRows = useMemo<[string, number][]>(
    () => preferences.accounts.map((a) => [a, balances[a] || 0]),
    [preferences.accounts, balances],
  );
  const payments = (screenState.collections?.payments || []).filter((p) => (p.fields?.Currency || preferences.currency) === preferences.currency);
  const debts = (screenState.collections?.debts || []).filter((d) => (d.fields?.Currency || preferences.currency) === preferences.currency);
  const paymentRows = payments.filter((p) => Number(p.fields?.Amount) > 0).map<[string, number]>((p) => [p.title, Math.round(Number(p.fields.Amount) * 100)]);
  const debtRows = debts.filter((d) => Number(d.fields?.Amount) > 0).map<[string, number]>((d) => [d.title, Math.round(Number(d.fields.Amount) * 100)]);
  const totalAssets = accountRows.reduce((s, [, v]) => s + v, 0);
  const totalPayments = paymentRows.reduce((s, [, v]) => s + v, 0);
  const totalDebts = debtRows.reduce((s, [, v]) => s + v, 0);

  const heatmapData = useMemo(() => {
    const today = localIsoDate();
    const endMs = Date.parse(`${today}T00:00:00Z`);
    const totals = new Map<string, number>();
    for (const r of records) {
      if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
      const d = recordStamp(r).slice(0, 10);
      totals.set(d, (totals.get(d) || 0) + Math.abs(r.cents));
    }
    const levels: number[] = [];
    let max = 0;
    let sum = 0;
    const raw: number[] = [];
    for (let i = 111; i >= 0; i--) {
      const iso = new Date(endMs - i * 86400000).toISOString().slice(0, 10);
      const cents = totals.get(iso) || 0;
      if (cents > max) max = cents;
      sum += cents;
      raw.push(cents);
    }
    for (const cents of raw) {
      if (cents <= 0 || max <= 0) levels.push(0);
      else {
        const ratio = cents / max;
        levels.push(ratio >= 0.78 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1);
      }
    }
    return { levels, avg: Math.round(sum / 112) };
  }, [records]);

  const cashFlowBuckets = useMemo(() => {
    const now = new Date();
    const out: { key: string; label: string; income: number; expense: number; net: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push({
        key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`,
        label: dt.toLocaleDateString("en", { month: "short" }),
        income: 0,
        expense: 0,
        net: 0,
      });
    }
    const map = new Map(out.map((b) => [b.key, b]));
    for (const r of records) {
      if (r.destination || r.category === "Opening") continue;
      const b = map.get(recordStamp(r).slice(0, 7));
      if (!b) continue;
      if (r.cents > 0) b.income += r.cents;
      else b.expense += Math.abs(r.cents);
    }
    for (const b of out) b.net = Math.max(0, b.income - b.expense);
    return out;
  }, [records]);

  const shareSpec: SummaryCardSpec | null = useMemo(() => {
    if (!shareOpen) return null;
    const periodText = period === 0 ? "All dates" : `Last ${period} days`;
    let chart: ShareChartSpec | undefined;
    let heading = `${formatMoney(summary.spent, preferences.currency)}`;
    let subheading = `${periodText} · ${tab}`;
    let rows: [string, string][] = cats.slice(0, 4).map((c) => [c.name, formatMoney(Math.round(c.amount * 100), preferences.currency)]);

    if (shareChart === "donut" && cats.length) {
      chart = {
        kind: "donut",
        slices: cats.map((c) => ({ name: c.name, amount: c.amount })),
        centerValue: Math.round(cats.reduce((s, c) => s + c.amount, 0)).toLocaleString("en-GB"),
        centerLabel: `Total · ${preferences.currency}`,
        currency: preferences.currency,
      };
      heading = `${Math.round(cats.reduce((s, c) => s + c.amount, 0)).toLocaleString("en-GB")} ${preferences.currency}`;
      subheading = `${periodText} · Category breakdown`;
    } else if (shareChart === "heatmap") {
      chart = {
        kind: "heatmap",
        levels: heatmapData.levels,
        avgLabel: `Avg. ${formatMoney(heatmapData.avg, preferences.currency)} / day`,
      };
      heading = `${formatMoney(heatmapData.avg, preferences.currency)} / day`;
      subheading = "Daily Spending · Last 112 days";
      rows = [
        ["Period spend", formatMoney(summary.spent, preferences.currency)],
        ["Active window", "112 days"],
      ];
    } else if (shareChart === "bars3d") {
      const totalNet = cashFlowBuckets.reduce((s, b) => s + b.net, 0);
      chart = {
        kind: "bars3d",
        buckets: cashFlowBuckets.map((b) => ({ label: b.label, income: b.income, expense: b.expense, net: b.net })),
        currency: preferences.currency,
      };
      heading = `${formatMoney(totalNet, preferences.currency)}`;
      subheading = "Monthly Cash Flow · 6-month net";
      rows = [
        ["Total income", formatMoney(cashFlowBuckets.reduce((s, b) => s + b.income, 0), preferences.currency)],
        ["Total expenses", formatMoney(cashFlowBuckets.reduce((s, b) => s + b.expense, 0), preferences.currency)],
      ];
    } else if (shareChart === "area" && series.length) {
      const vals = series.map((p) => p.value);
      chart = {
        kind: "area",
        values: vals,
        startLabel: series[0].label,
        endLabel: series[series.length - 1].label,
        lowLabel: `Low ${formatMoney(Math.round(Math.min(...vals) * 100), preferences.currency)}`,
        highLabel: `High ${formatMoney(Math.round(Math.max(...vals) * 100), preferences.currency)}`,
      };
      heading = `${formatBalance(totalAssets, preferences.currency)}`;
      subheading = `${periodText} · Balance over time`;
      rows = accountRows.slice(0, 3).map(([a, v]) => [a, formatBalance(v, preferences.currency)]);
    }

    if (tab === "Outlook" && !chart) {
      heading = formatMoney(totalPayments, preferences.currency);
      rows = paymentRows.slice(0, 5).map(([t, v]) => [t, formatMoney(v, preferences.currency)]);
    } else if (tab === "Credit" && !chart) {
      heading = formatMoney(totalDebts, preferences.currency);
      rows = debtRows.slice(0, 5).map(([t, v]) => [t, formatMoney(v, preferences.currency)]);
    }

    return {
      heading,
      subheading,
      badge: tab,
      chart,
      rows,
      ariaLabel: `OpenWalley ${tab} graph summary`,
    };
  }, [shareOpen, shareChart, tab, period, summary, cats, heatmapData, cashFlowBuckets, series, totalAssets, accountRows, totalPayments, paymentRows, totalDebts, debtRows, preferences.currency]);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <nav aria-label="Statistics view" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {["Balance", "Cash flow", "Spending", "Outlook", "Credit", "Reports", "Assets"].map((view) => (
          <button
            key={view}
            type="button"
            className="ow-chip"
            style={{ minHeight: 40, paddingInline: 12 }}
            aria-current={tab === view ? "page" : undefined}
            onClick={() => setTab(view)}
          >
            {view}
          </button>
        ))}
      </nav>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[7, 30, 84, 365, 0].map((d) => (
            <button key={d} type="button" className="ow-chip" aria-pressed={period === d} onClick={() => setPeriod(d)}>
              {d === 0 ? "All" : `${d}d`}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ow-btn ow-btn-primary"
          disabled={masked}
          onClick={() => {
            if (tab === "Balance" || tab === "Assets") setShareChart("area");
            else if (tab === "Cash flow" || tab === "Reports") setShareChart("bars3d");
            else setShareChart("donut");
            setShareOpen(true);
          }}
        >
          Share statistics
        </button>
      </div>

      {(tab === "Balance" || tab === "Assets") && (
        <>
          <section className="ow-surface-card" style={{ display: "grid", gap: 4 }}>
            <span className="ow-muted" style={{ fontSize: 13 }}>{tab === "Assets" ? "Net assets today" : "Total balance"}</span>
            <strong className="ow-tabular" style={{ font: "650 32px/1.1 var(--heading)" }}>
              {masked ? "****" : formatBalance(totalAssets, preferences.currency)}
            </strong>
          </section>
          {series.length > 0 && <BklitBalanceChart points={series} currency={preferences.currency} masked={masked} />}
          <BarList title="Account balances today" items={accountRows} currency={preferences.currency} masked={masked} emptyText="Add an account to see balances." />
          <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Net-worth snapshots</h2>
                <span className="ow-muted" style={{ fontSize: 12 }}>Saved locally on this device</span>
              </div>
              <button
                type="button"
                className="ow-btn ow-btn-secondary"
                onClick={() => {
                  const today = localIsoDate();
                  const next = [{ date: today, cents: totalAssets, currency: preferences.currency }, ...snapshots.filter((s) => !(s.date === today && s.currency === preferences.currency))].slice(0, 24);
                  persistSnapshots(next);
                }}
              >
                Save snapshot
              </button>
            </div>
            {!snapshots.length ? (
              <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>Save your first snapshot to track net worth over time.</p>
            ) : (
              snapshots.map((snap, idx) => {
                const prev = snapshots[idx + 1];
                const delta = prev && prev.currency === snap.currency ? snap.cents - prev.cents : null;
                return (
                  <div key={`${snap.date}-${snap.currency}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, borderBottom: "1px solid var(--rule)", paddingBottom: 8 }}>
                    <div>
                      <strong style={{ fontSize: 14 }}>{snap.date}</strong>
                      {delta !== null && (
                        <div className="ow-muted ow-tabular" style={{ fontSize: 12 }}>
                          {masked ? "****" : `${delta >= 0 ? "+" : "−"}${formatMoney(Math.abs(delta), snap.currency)} vs prior`}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong className="ow-tabular" style={{ fontSize: 14 }}>
                        {masked ? "****" : formatBalance(snap.cents, snap.currency)}
                      </strong>
                      <button
                        type="button"
                        className="ow-btn ow-btn-danger-link"
                        style={{ minHeight: 32, paddingInline: 6, fontSize: 12 }}
                        onClick={() => persistSnapshots(snapshots.filter((x) => !(x.date === snap.date && x.currency === snap.currency)))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </>
      )}

      {tab === "Cash flow" && (
        <>
          <section className="ow-gauge-grid">
            <StatGauge ratio={summary.income > 0 ? summary.savingsRate : null} valueText={summary.income > 0 ? `${Math.round(summary.savingsRate * 100)}%` : "—"} label="Savings rate" caption={period === 0 ? "All dates" : `Last ${period} days`} />
            <StatGauge ratio={summary.expenseRatio} valueText={`${Math.round(summary.expenseRatio * 100)}%`} label="Expense ratio" caption={masked ? "****" : formatMoney(summary.spent, preferences.currency)} />
          </section>
          <BarList
            title="Cash flow"
            items={[
              ["Income", summary.income],
              ["Expenses", summary.spent],
              ["Net", summary.net],
            ]}
            currency={preferences.currency}
            masked={masked}
            emptyText="No income or expenses in this period."
          />
          {series.length > 0 && <BklitBalanceChart points={series} currency={preferences.currency} masked={masked} />}
        </>
      )}

      {tab === "Spending" && (
        <>
          <div className="ow-stats-bento">
            <BudgetDonut categories={cats} currency={preferences.currency} title="Category Breakdown" tone="Mono" masked={masked} />
            <DailySpendingHeatmap records={records} currency={preferences.currency} masked={masked} />
            <MonthlyCashFlow3D records={records} currency={preferences.currency} masked={masked} />
            <SpendingVelocityCard records={records} deltas={deltas} currency={preferences.currency} masked={masked} />
          </div>
          <BarList
            title="Spending by category"
            items={cats.map((c) => [c.name, Math.round(c.amount * 100)])}
            currency={preferences.currency}
            masked={masked}
            emptyText="No expenses in this period."
          />
          <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Recurring &amp; subscriptions</h2>
            {!subscriptions.length ? (
              <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>No repeated same-merchant charges detected across the last 120 days.</p>
            ) : (
              subscriptions.map((sub) => (
                <div key={sub.merchant} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, borderBottom: "1px solid var(--rule)", paddingBottom: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>{sub.merchant}</strong>
                    <div className="ow-muted" style={{ fontSize: 12 }}>
                      {sub.count}× · every ~{sub.avgIntervalDays}d · last {sub.lastDate}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <strong className="ow-tabular" style={{ fontSize: 14 }}>
                      {masked ? "****" : formatMoney(sub.latestCents, preferences.currency)}
                    </strong>
                    {sub.priceIncreased && (
                      <div style={{ fontSize: 11, color: "var(--danger)", fontWeight: 600 }}>Price up</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        </>
      )}

      {tab === "Outlook" && (
        <>
          <section className="ow-surface-card" style={{ display: "grid", gap: 4 }}>
            <span className="ow-muted" style={{ fontSize: 13 }}>Planned payments ({paymentRows.length})</span>
            <strong className="ow-tabular" style={{ font: "650 32px/1.1 var(--heading)" }}>
              {masked ? "****" : formatMoney(totalPayments, preferences.currency)}
            </strong>
          </section>
          <BarList title="Saved planned payments" items={paymentRows} currency={preferences.currency} masked={masked} emptyText="Create a planned payment to see it here." />
          <a href="#118" className="ow-btn ow-btn-secondary">Manage planned payments</a>
        </>
      )}

      {tab === "Credit" && (
        <>
          <section className="ow-surface-card" style={{ display: "grid", gap: 4 }}>
            <span className="ow-muted" style={{ fontSize: 13 }}>Recorded debts ({debtRows.length})</span>
            <strong className="ow-tabular" style={{ font: "650 32px/1.1 var(--heading)" }}>
              {masked ? "****" : formatMoney(totalDebts, preferences.currency)}
            </strong>
          </section>
          <BarList title="Recorded debts" items={debtRows} currency={preferences.currency} masked={masked} emptyText="Add a debt to see it here." />
          <a href="#96" className="ow-btn ow-btn-secondary">Manage debts</a>
        </>
      )}

      {tab === "Reports" && (
        <>
          <BarList
            title="Cash flow"
            items={[
              ["Income", summary.income],
              ["Expenses", summary.spent],
              ["Net", summary.net],
            ]}
            currency={preferences.currency}
            masked={masked}
            emptyText="No records in this period."
          />
          <BudgetDonut categories={cats} currency={preferences.currency} title="Expense breakdown" tone="Mono" masked={masked} />
          <BarList
            title="Expense breakdown by category"
            items={cats.map((c) => [c.name, Math.round(c.amount * 100)])}
            currency={preferences.currency}
            masked={masked}
            emptyText="No expenses in this period."
          />
          {subscriptions.length > 0 && (
            <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
              <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Detected subscriptions</h2>
              {subscriptions.map((sub) => (
                <div key={sub.merchant} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--rule)", paddingBottom: 8 }}>
                  <span>{sub.merchant} · ~{sub.avgIntervalDays}d</span>
                  <strong className="ow-tabular">
                    {masked ? "****" : formatMoney(sub.latestCents, preferences.currency)}
                    {sub.priceIncreased ? " ↑" : ""}
                  </strong>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename={`openwalley-${tab.toLowerCase().replace(/\s+/g, "-")}-${shareChart}.png`}
        spec={shareSpec}
        switcher={
          <SegmentedControl
            label="Graph to include"
            value={shareChart}
            onChange={(v) => setShareChart(v as "donut" | "heatmap" | "bars3d" | "area")}
            layout="fill"
          >
            <SegmentedControlItem value="donut" label="Ring" />
            <SegmentedControlItem value="heatmap" label="Heatmap" />
            <SegmentedControlItem value="bars3d" label="Cash flow" />
            <SegmentedControlItem value="area" label="Balance" />
          </SegmentedControl>
        }
      />
    </div>
  );
}

export function GoalsScreen() {
  const { preferences, screenState, masked, refresh } = useAppState();
  const [tab, setTab] = useState("Active");
  const goals = screenState.collections?.goals || [];
  const [editing, setEditing] = useState<CollectionItem | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("0");
  const [addAmountGoal, setAddAmountGoal] = useState<string | null>(null);
  const [delta, setDelta] = useState("");

  const filtered = goals.filter((g) => (g.fields?.Status || "Active") === tab);

  if (editing !== undefined) {
    return (
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !(Number(target) > 0)) return;
          upsertCollectionItem(
            screenState,
            "goals",
            {
              title: name.trim(),
              fields: { Name: name.trim(), "Target amount": Number(target).toFixed(2), "Saved already": Number(saved || 0).toFixed(2), Status: editing?.fields?.Status || "Active" },
            },
            editing?.title,
          );
          refresh();
          setEditing(undefined);
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editing ? "Edit goal" : "New goal"}</h2>
        <label className="ow-field"><span>Name</span><input className="ow-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="ow-field"><span>Target ({preferences.currency})</span><input className="ow-input" type="number" step="0.01" min="0.01" required value={target} onChange={(e) => setTarget(e.target.value)} /></label>
        <label className="ow-field"><span>Saved already</span><input className="ow-input" type="number" step="0.01" min="0" value={saved} onChange={(e) => setSaved(e.target.value)} /></label>
        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="ow-btn ow-btn-primary">Save goal</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setEditing(undefined)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <SegmentedControl label="Goal status" value={tab} onChange={setTab}>
        <SegmentedControlItem value="Active" label="Active" />
        <SegmentedControlItem value="Paused" label="Paused" />
        <SegmentedControlItem value="Reached" label="Reached" />
      </SegmentedControl>
      {filtered.map((g) => {
        const s = Number(g.fields?.["Saved already"] || 0);
        const t = Number(g.fields?.["Target amount"] || 1);
        const ratio = Math.min(1, s / t);
        return (
          <div key={g.title} className="ow-page-card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <strong style={{ fontSize: 18 }}>{g.title}</strong>
                <div className="ow-muted ow-tabular" style={{ fontSize: 13 }}>
                  {masked ? "****" : `${s.toLocaleString()} / ${t.toLocaleString()} ${preferences.currency}`}
                </div>
              </div>
              <div style={{ width: 112 }}>
                <StatGauge ratio={ratio} valueText={`${Math.floor(ratio * 100)}%`} label={tab} caption="Goal" />
              </div>
            </div>
            {addAmountGoal === g.title ? (
              <div style={{ display: "flex", gap: 8 }}>
                <input className="ow-input" type="number" step="0.01" placeholder="Add amount" value={delta} onChange={(e) => setDelta(e.target.value)} />
                <button
                  type="button"
                  className="ow-btn ow-btn-primary"
                  onClick={() => {
                    const nextSaved = s + Number(delta || 0);
                    upsertCollectionItem(screenState, "goals", { ...g, fields: { ...g.fields, "Saved already": nextSaved.toFixed(2), Status: nextSaved >= t ? "Reached" : g.fields?.Status || "Active" } }, g.title);
                    setAddAmountGoal(null);
                    setDelta("");
                    refresh();
                  }}
                >
                  Add
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button type="button" className="ow-btn ow-btn-primary" onClick={() => setAddAmountGoal(g.title)}>Add saved</button>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditing(g); setName(g.title); setTarget(String(g.fields?.["Target amount"] || "")); setSaved(String(g.fields?.["Saved already"] || "0")); }}>Edit</button>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { upsertCollectionItem(screenState, "goals", { ...g, fields: { ...g.fields, Status: tab === "Paused" ? "Active" : "Paused" } }, g.title); refresh(); }}>{tab === "Paused" ? "Resume" : "Pause"}</button>
                <button type="button" className="ow-btn ow-btn-danger-link" onClick={() => { if (confirm(`Delete goal "${g.title}"?`)) { removeCollectionItem(screenState, "goals", g.title); refresh(); } }}>Delete</button>
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="ow-btn ow-btn-primary" onClick={() => { setEditing(null); setName(""); setTarget(""); setSaved("0"); }}>New goal</button>
    </div>
  );
}

export function InvestmentsLoansScreen({ createMode = false }: { createMode?: boolean }) {
  const { preferences, masked, refresh } = useAppState();
  const [creating, setCreating] = useState(createMode);
  const [editing, setEditing] = useState<InvestmentLoan | null>(null);
  const [name, setName] = useState("");
  const [principal, setPrincipal] = useState("");
  const [start, setStart] = useState(localIsoDate());
  const [rate, setRate] = useState("");
  const [rateMonths, setRateMonths] = useState<"12" | "1">("12");
  const [interval, setInterval] = useState<"1" | "12">("1");
  const [compound, setCompound] = useState(false);
  const [payoutAmt, setPayoutAmt] = useState<Record<string, string>>({});

  const loans = readLoans();

  if (creating || editing) {
    return (
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 14 }}
        onSubmit={(e) => {
          e.preventDefault();
          const p = Math.round(Number(principal) * 100);
          if (!name.trim() || !(p > 0)) return;
          saveLoan(
            {
              name: name.trim(),
              principal: p,
              start,
              rate: Number(rate) || 0,
              rateMonths: rateMonths === "12" ? 12 : 1,
              interval: interval === "1" ? 1 : 12,
              compound,
            },
            editing?.key,
          );
          setCreating(false);
          setEditing(null);
          refresh();
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editing ? "Edit loan" : "New investment loan"}</h2>
        <label className="ow-field"><span>Borrower or loan name</span><input className="ow-input" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="ow-field"><span>Principal ({preferences.currency})</span><input className="ow-input" type="number" step="0.01" min="0.01" required value={principal} onChange={(e) => setPrincipal(e.target.value)} /></label>
        <label className="ow-field"><span>Start date</span><input className="ow-input" type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="ow-field"><span>Interest rate (%)</span><input className="ow-input" type="number" step="any" min="0" max="100" required value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        <SegmentedControl label="Rate applies" value={rateMonths} onChange={(v) => setRateMonths(v as "12" | "1")}>
          <SegmentedControlItem value="12" label="Per year" />
          <SegmentedControlItem value="1" label="Per month" />
        </SegmentedControl>
        <SegmentedControl label="Frequency" value={interval} onChange={(v) => setInterval(v as "1" | "12")}>
          <SegmentedControlItem value="1" label="Monthly" />
          <SegmentedControlItem value="12" label="Annually" />
        </SegmentedControl>
        <Switch label="Add interest to balance (compound)" value={compound} onChange={setCompound} />
        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="ow-btn ow-btn-primary">Save loan</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setCreating(false); setEditing(null); }}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p className="ow-muted" style={{ margin: 0 }}>Track peer-to-peer loans and scheduled interest locally on this device.</p>
      {loans.map(({ loan, payouts }) => {
        const s = computeLoanSchedule(loan);
        return (
          <details key={loan.key} className="ow-page-card" open>
            <summary style={{ cursor: "pointer", font: "650 18px var(--heading)", marginBottom: 10 }}>{loan.name}</summary>
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span className="ow-muted">Principal</span><strong className="ow-tabular">{masked ? "****" : formatMoney(loan.principal, preferences.currency)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span className="ow-muted">Rate</span><strong className="ow-tabular">{loan.rate}% / {loan.rateMonths === 12 ? "year" : "month"}</strong></div>
              {s && <div style={{ display: "flex", justifyContent: "space-between" }}><span className="ow-muted">Next interest · {s.next}</span><strong className="ow-tabular">{masked ? "****" : formatMoney(s.installment, preferences.currency)}</strong></div>}
              {!loan.compound && (
                <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
                  {payouts.map((p) => (
                    <div key={p.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="ow-muted">{p.date} · {masked ? "****" : formatMoney(p.cents, preferences.currency)}</span>
                      <button type="button" className="ow-btn ow-btn-danger-link" onClick={() => { deleteLoanPayout(p.key); refresh(); }}>Delete</button>
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 8 }}>
                    <input className="ow-input" type="number" step="0.01" placeholder="Payout received" value={payoutAmt[loan.key] || ""} onChange={(e) => setPayoutAmt({ ...payoutAmt, [loan.key]: e.target.value })} />
                    <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { const c = Math.round(Number(payoutAmt[loan.key]) * 100); if (c > 0) { addLoanPayout(loan.key, localIsoDate(), c); setPayoutAmt({ ...payoutAmt, [loan.key]: "" }); refresh(); } }}>Log</button>
                  </div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditing(loan); setName(loan.name); setPrincipal((loan.principal / 100).toFixed(2)); setStart(loan.start); setRate(String(loan.rate)); setRateMonths(String(loan.rateMonths) as "12" | "1"); setInterval(String(loan.interval) as "1" | "12"); setCompound(loan.compound); }}>Edit</button>
                <button type="button" className="ow-btn ow-btn-danger-link" onClick={() => { if (confirm(`Delete loan "${loan.name}"?`)) { deleteLoan(loan.key); refresh(); } }}>Delete</button>
              </div>
            </div>
          </details>
        );
      })}
      <button type="button" className="ow-btn ow-btn-primary" onClick={() => setCreating(true)}>Add a loan</button>
    </div>
  );
}
