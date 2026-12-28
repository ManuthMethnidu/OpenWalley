"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  Landmark,
  Plus,
  ShoppingBasket,
  Tag,
  TrainFront,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { AppFooter, AppHeader } from "@/components/AppHeader";
import { useAppState } from "@/components/AppProviders";
import { BklitBalanceChart } from "@/components/BklitBalanceChart";
import { BudgetDonut } from "@/components/BudgetDonut";
import { FloatingDock } from "@/components/FloatingDock";
import { RecordDetailDialog } from "@/components/RecordDetailDialog";
import { RecordEntryDialog } from "@/components/RecordEntryDialog";
import { RollingMoney } from "@/components/RollingMoney";
import { SafeToSpendCard } from "@/components/SafeToSpendCard";
import { StatGauge } from "@/components/StatGauge";
import { balanceSeries, categoryBreakdown, spendingSummary30d } from "@/lib/analytics";
import { writeWidgetSnapshot } from "@/lib/native-plugins";
import { evaluateBudget, nextPaymentDue } from "@/lib/planning";
import { computeSafeToSpend, parseBankSms } from "@/lib/smart-ledger";
import {
  computeBalances,
  formatBalance,
  formatMoney,
  formatSignedMoney,
  localIsoDate,
  recordStamp,
  saveScreenState,
} from "@/lib/storage";
import type { LedgerRecord } from "@/lib/types";

function CategoryGlyph({ record }: { record: LedgerRecord }) {
  if (record.destination) return <ArrowLeftRight size={17} strokeWidth={1.8} />;
  if (record.category === "Food") return <ShoppingBasket size={17} strokeWidth={1.8} />;
  if (record.category === "Travel") return <TrainFront size={17} strokeWidth={1.8} />;
  if (record.category === "Income") return <TrendingUp size={17} strokeWidth={1.8} />;
  if (record.category === "Opening") return <Landmark size={17} strokeWidth={1.8} />;
  return <Tag size={17} strokeWidth={1.8} />;
}

function formatCompact(cents: number): string {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(Math.abs(cents) / 100);
}

export default function HomePage() {
  const { ready, records, preferences, screenState, masked, refresh } = useAppState();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState(0);
  const [accountFilter, setAccountFilter] = useState("All");
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryOpenSms, setEntryOpenSms] = useState(false);
  const [entryAutoVoice, setEntryAutoVoice] = useState(false);
  const [entryAutoReceipt, setEntryAutoReceipt] = useState(false);
  const [editingRecord, setEditingRecord] = useState<LedgerRecord | null>(null);
  const [draftTemplate, setDraftTemplate] = useState<any>(null);
  const [detailRecord, setDetailRecord] = useState<LedgerRecord | null>(null);
  const [paydayDay, setPaydayDay] = useState(1);
  const [status, setStatus] = useState("");
  const recordsRef = useRef<HTMLElement>(null);

  const scrollToRecords = (smooth = true) => {
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        recordsRef.current?.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "auto", block: "start" });
      });
    });
  };

  const scrollToTop = () => {
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const openRecordsView = () => {
    setExpanded(true);
    try {
      const url = new URL(location.href);
      url.searchParams.set("view", "records");
      history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {}
    scrollToRecords(true);
  };

  const openHomeView = () => {
    setExpanded(false);
    try {
      const url = new URL(location.href);
      url.searchParams.delete("view");
      if (url.hash === "#records") url.hash = "";
      history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {}
    scrollToTop();
  };

  useEffect(() => {
    try {
      const savedPayday = Number(localStorage.getItem("ow-payday-day"));
      if (Number.isFinite(savedPayday) && savedPayday >= 1 && savedPayday <= 28) setPaydayDay(Math.floor(savedPayday));
    } catch {}
  }, []);

  useEffect(() => {
    const syncUrlState = () => {
      const qs = new URLSearchParams(location.search);
      if (qs.get("view") === "records" || location.hash === "#records") {
        setExpanded(true);
        scrollToRecords(false);
      }
      const sharedText = [qs.get("share_title") || "", qs.get("share_text") || ""].filter(Boolean).join(" ").trim();
      if (sharedText) {
        const parsed = parseBankSms(sharedText);
        setEditingRecord(null);
        setEntryOpenSms(true);
        setEntryAutoVoice(false);
        setDraftTemplate({
          type: parsed.kind,
          amount: parsed.amount || "",
          account: parsed.accountHint,
          category: parsed.category,
          note: parsed.merchant || sharedText.slice(0, 48),
          payee: parsed.merchant,
          dateTime: parsed.dateTime,
          rawSms: sharedText,
        });
        setEntryOpen(true);
        qs.delete("share_title");
        qs.delete("share_text");
        const clean = qs.toString();
        history.replaceState(null, "", `${location.pathname}${clean ? `?${clean}` : ""}${location.hash}`);
        return;
      }
      if (
        location.hash === "#add-record" ||
        location.hash === "#new-expense" ||
        location.hash === "#new-income" ||
        location.hash === "#new-transfer"
      ) {
        setEditingRecord(null);
        setEntryOpenSms(false);
        setEntryAutoVoice(false);
        setDraftTemplate(
          location.hash === "#new-income"
            ? { type: "Income" }
            : location.hash === "#new-transfer"
              ? { type: "Transfer" }
              : { type: "Expense" },
        );
        setEntryOpen(true);
      }
    };
    syncUrlState();
    const onShowRecords = () => openRecordsView();
    const onShowHome = () => openHomeView();
    window.addEventListener("hashchange", syncUrlState);
    window.addEventListener("popstate", syncUrlState);
    window.addEventListener("ow:show-records", onShowRecords);
    window.addEventListener("ow:show-home", onShowHome);
    return () => {
      window.removeEventListener("hashchange", syncUrlState);
      window.removeEventListener("popstate", syncUrlState);
      window.removeEventListener("ow:show-records", onShowRecords);
      window.removeEventListener("ow:show-home", onShowHome);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const qs = new URLSearchParams(location.search);
    if (qs.get("view") === "records" || location.hash === "#records") {
      setExpanded(true);
      scrollToRecords(true);
    }
  }, [ready]);

  const balances = useMemo(
    () => computeBalances(records, preferences.accounts),
    [records, preferences.accounts],
  );
  const totalBalance = useMemo(
    () => Object.values(balances).reduce((a, b) => a + b, 0),
    [balances],
  );

  const donutCats = useMemo(() => categoryBreakdown(records, period), [records, period]);
  const summary30d = useMemo(() => spendingSummary30d(records), [records]);
  const series = useMemo(() => balanceSeries(records, period), [records, period]);

  const balanceDelta = useMemo(() => {
    if (series.length < 2) return null;
    const first = series[0].value;
    const last = series[series.length - 1].value;
    const delta = Math.round((last - first) * 100);
    const pct = first !== 0 ? Math.round(((last - first) / Math.abs(first)) * 100) : null;
    return { delta, pct };
  }, [series]);

  const safeToSpend = useMemo(
    () =>
      computeSafeToSpend({
        totalBalanceCents: totalBalance,
        payments: screenState.collections?.payments || [],
        currency: preferences.currency,
        paydayDay,
      }),
    [totalBalance, screenState.collections, preferences.currency, paydayDay],
  );

  useEffect(() => {
    if (!ready) return;
    void writeWidgetSnapshot({
      totalBalanceCents: totalBalance,
      dailySafeCents: safeToSpend.dailyAllowanceCents,
      currency: preferences.currency,
      updatedAt: new Date().toISOString(),
    });
  }, [ready, totalBalance, safeToSpend.dailyAllowanceCents, preferences.currency]);

  const topBudget = useMemo(() => {
    const list = screenState.collections?.budgets || [];
    if (!list.length) return null;
    const item = list[0];
    if (!item?.fields?.Amount) return null;
    const ev = evaluateBudget(item.fields, records);
    return { title: item.title, ...ev };
  }, [screenState.collections, records]);

  const upcomingAlerts = useMemo(() => {
    const today = localIsoDate();
    const alerts: {
      key: string;
      pillText: string;
      subtitle: string;
      href: string;
      log?: () => void;
      dismiss?: () => void;
    }[] = [];

    for (const item of screenState.collections?.payments || []) {
      const f = item.fields;
      if (!f || f["Notify me"] === false) continue;
      const due = nextPaymentDue(f, today);
      if (!due || f.dismissed === due) continue;
      const diff = Math.round((Date.parse(due) - Date.parse(today)) / 86400000);
      if (diff <= 7) {
        const markDismissed = () => {
          const nextPayments = (screenState.collections?.payments || []).map((p) =>
            p.title === item.title ? { ...p, fields: { ...p.fields, dismissed: due } } : p,
          );
          saveScreenState({
            ...screenState,
            collections: { ...(screenState.collections || {}), payments: nextPayments },
          });
          refresh();
        };
        const when = diff === 0 ? "due today" : diff < 0 ? "overdue" : `due in ${diff} ${diff === 1 ? "day" : "days"}`;
        alerts.push({
          key: `p-${item.title}`,
          pillText: `${item.title} ${when}`,
          subtitle: `${due} · ${masked ? "****" : formatMoney(Math.round((Number(f.Amount) || 0) * 100), f.Currency || preferences.currency)}`,
          href: "/screens#123",
          log: () => {
            setEditingRecord(null);
            setEntryOpenSms(false);
            setEntryAutoVoice(false);
            setDraftTemplate({
              type: f.Type === "Income" ? "Income" : "Expense",
              amount: String(f.Amount || ""),
              account: f.Account || preferences.accounts[0],
              note: item.title,
              dateTime: `${today}T12:00`,
              onCommitDismiss: markDismissed,
            });
            setEntryOpen(true);
          },
          dismiss: markDismissed,
        });
      }
    }

    for (const item of screenState.collections?.budgets || []) {
      const f = item.fields;
      if (!f || Number(f.Amount) <= 0 || (f.Currency && f.Currency !== preferences.currency)) continue;
      const ev = evaluateBudget(f, records, today);
      const over = ev.ratio >= 1;
      const trending = !over && f["Trending over"] !== false && ev.forecast > ev.limit;
      if (over || trending || ev.ratio >= 0.8) {
        alerts.push({
          key: `b-${item.title}`,
          pillText: `${item.title} · ${over ? "Over budget" : trending ? "Trending over" : `${ev.pct}% used`}`,
          subtitle: `${f.Period || "Monthly"} · ${masked ? "****" : `${formatMoney(ev.spent)} of ${formatMoney(ev.limit)} ${preferences.currency}`}`,
          href: "/screens#114",
        });
      }
    }
    return alerts;
  }, [screenState, records, preferences.currency, preferences.accounts, masked, refresh]);

  const filteredRecords = useMemo(() => {
    const cutoff = period > 0 ? Date.now() - period * 86400000 : 0;
    const q = query.trim().toLowerCase();
    return [...records]
      .sort((a, b) => recordStamp(b).localeCompare(recordStamp(a)))
      .filter((r) => {
        if (accountFilter !== "All" && r.account !== accountFilter && r.destination !== accountFilter) return false;
        if (cutoff && Date.parse(recordStamp(r)) < cutoff) return false;
        if (q) {
          const hay = `${r.title} ${r.category} ${r.label || ""} ${r.account} ${r.metadata?.Payee || ""} ${r.metadata?.Labels || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [records, period, query, accountFilter]);

  const visibleRecords = expanded ? filteredRecords : filteredRecords.slice(0, 6);

  if (!ready) {
    return (
      <>
        <AppHeader />
        <main className="ow-main">
          <p className="ow-muted">Loading ledger…</p>
        </main>
      </>
    );
  }

  return (
    <>
      <AppHeader />
      <main className="ow-main">
        {/* Concept 2: Dynamic Island floating bill alert pill */}
        {upcomingAlerts.length > 0 && (
          <div className="ow-island-wrap" role="region" aria-label="Upcoming reminders">
            <motion.div
              className="ow-island-pill"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            >
              <span className="ow-island-dot" aria-hidden="true" />
              <Link
                href={upcomingAlerts[0].href}
                style={{ color: "var(--ink)", textDecoration: "none", fontWeight: 550, overflowWrap: "anywhere" }}
              >
                {upcomingAlerts[0].pillText}
              </Link>
              {upcomingAlerts[0].log && (
                <button type="button" className="ow-island-log" onClick={upcomingAlerts[0].log}>
                  Log payment
                </button>
              )}
              {upcomingAlerts[0].dismiss && (
                <button
                  type="button"
                  className="ow-island-dismiss"
                  aria-label="Dismiss reminder"
                  onClick={upcomingAlerts[0].dismiss}
                >
                  <X size={14} strokeWidth={2} />
                </button>
              )}
            </motion.div>
          </div>
        )}

        {/* Concept 1: Asymmetric Bento Desktop Grid / Concept 2 Stacked Mobile Bento */}
        <div className="ow-home-bento">
          <motion.div
            className="ow-bento-col"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
          >
            {/* Card 1: Total Balance + Clay Account Tiles */}
            <section className="ow-page-card" aria-labelledby="balance-title" style={{ display: "grid", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <h2 id="balance-title" style={{ margin: 0, font: "550 14px var(--body)", color: "var(--quiet)" }}>
                  Total balance
                </h2>
                <span className="ow-muted" style={{ fontSize: 12 }}>All dates</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div className="ow-display-balance">
                  <RollingMoney cents={totalBalance} currency={preferences.currency} masked={masked} />
                </div>
                {balanceDelta && (
                  <span className="ow-delta-pill">
                    {masked
                      ? "••••"
                      : `${balanceDelta.delta >= 0 ? "+" : "−"}${formatCompact(balanceDelta.delta)}${balanceDelta.pct !== null ? ` (${balanceDelta.pct >= 0 ? "+" : ""}${balanceDelta.pct}%)` : ""}`}
                  </span>
                )}
              </div>
              <div className="ow-account-grid">
                {preferences.accounts.map((acc) => {
                  const isBank = /bank|card|sav/i.test(acc);
                  return (
                    <Link key={acc} href="/screens#3" className="ow-account-tile">
                      <span className="ow-clay-icon" aria-hidden="true">
                        {isBank ? <Landmark size={18} strokeWidth={1.85} /> : <Wallet size={18} strokeWidth={1.85} />}
                      </span>
                      <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
                        <span className="ow-muted" style={{ fontSize: 12 }}>{acc}</span>
                        <motion.strong
                          key={masked ? "m" : "v"}
                          initial={{ opacity: 0, filter: "blur(5px)", y: masked ? 3 : -3 }}
                          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                          className="ow-tabular"
                          style={{ font: "650 clamp(15px, 3.8vw, 18px)/1.15 var(--heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                        >
                          {masked ? "****" : formatBalance(balances[acc] || 0)}
                        </motion.strong>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Card 2: Bencho BudgetDonut */}
            <BudgetDonut
              categories={donutCats}
              currency={preferences.currency}
              title="Spending breakdown"
              tone="Mono"
              masked={masked}
            />

            {/* Card 3: Bklit Balance over time (Area | Gauge) */}
            {series.length > 0 && (
              <BklitBalanceChart points={series} currency={preferences.currency} masked={masked} />
            )}
          </motion.div>

          <motion.div
            className="ow-bento-col"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05, ease: [0.2, 0, 0, 1] }}
          >
            {/* Card 4: Recent / All Records */}
            <section
              ref={recordsRef}
              id="records"
              className="ow-page-card"
              aria-labelledby="records-title"
              style={{ display: "grid", gap: 12, scrollMarginTop: 88 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <h2 id="records-title" style={{ margin: 0, font: "600 18px var(--heading)", letterSpacing: "-0.02em" }}>
                  {expanded ? "All records" : "Recent records"}
                </h2>
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  style={{
                    background: "none",
                    border: 0,
                    color: "var(--quiet)",
                    textDecoration: "underline",
                    textUnderlineOffset: 4,
                    minHeight: 36,
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  {expanded ? "Show recent" : "View all"}
                </button>
              </div>

              {expanded && (
                <div style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
                    <input
                      className="ow-input"
                      type="search"
                      placeholder="Search name, category, payee…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Search records"
                    />
                    <select
                      className="ow-select"
                      value={period}
                      onChange={(e) => setPeriod(Number(e.target.value))}
                      aria-label="Filter period"
                      style={{ width: "auto" }}
                    >
                      <option value={0}>All dates</option>
                      <option value={7}>7 days</option>
                      <option value={30}>30 days</option>
                      <option value={84}>12 weeks</option>
                      <option value={365}>365 days</option>
                    </select>
                  </div>
                  <div className="ow-scroll-row" role="group" aria-label="Filter by account">
                    {["All", ...preferences.accounts].map((a) => (
                      <button
                        key={a}
                        type="button"
                        className="ow-chip"
                        aria-pressed={accountFilter === a}
                        onClick={() => setAccountFilter(a)}
                      >
                        {a === "All" ? "All accounts" : a}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ borderTop: "1px solid var(--rule)" }}>
                {!visibleRecords.length ? (
                  <p className="ow-muted" style={{ paddingBlock: 20, margin: 0, fontSize: 14 }}>
                    No records match this view yet. Tap + to add a record.
                  </p>
                ) : (
                  visibleRecords.map((r) => (
                    <button key={r.id} type="button" className="ow-record-row" onClick={() => setDetailRecord(r)}>
                      <span
                        className="ow-clay-icon"
                        style={{ width: 34, height: 34, borderRadius: 10 }}
                        aria-hidden="true"
                      >
                        <CategoryGlyph record={r} />
                      </span>
                      <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
                        <strong style={{ fontSize: 14, fontWeight: 550, overflowWrap: "anywhere" }}>{r.title}</strong>
                        <span className="ow-muted" style={{ fontSize: 12 }}>
                          {r.destination ? `${r.account} → ${r.destination}` : r.account} · {r.label || r.category} · {recordStamp(r).slice(0, 10)}
                        </span>
                      </span>
                      <motion.strong
                        key={masked ? "m" : "v"}
                        initial={{ opacity: 0, filter: "blur(4px)" }}
                        animate={{ opacity: 1, filter: "blur(0px)" }}
                        transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                        className="ow-tabular"
                        style={{ whiteSpace: "nowrap", fontSize: 14, fontWeight: 600 }}
                      >
                        {formatSignedMoney(r, preferences.currency, masked)}
                      </motion.strong>
                    </button>
                  ))
                )}
              </div>

              <button
                type="button"
                className="ow-btn ow-btn-primary"
                style={{ width: "100%" }}
                onClick={() => {
                  setEditingRecord(null);
                  setEntryOpenSms(false);
                  setEntryAutoVoice(false);
                  setDraftTemplate(null);
                  setEntryOpen(true);
                }}
              >
                <Plus size={17} strokeWidth={2.1} />
                Add record
              </button>

              {status && (
                <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
                  {status}
                </p>
              )}
            </section>

            {/* Card 5: Concept 1 Wide Semi-Circular Safe to Spend Radial Gauge */}
            <SafeToSpendCard
              dailyAllowanceCents={safeToSpend.dailyAllowanceCents}
              disposableCents={safeToSpend.disposableCents}
              upcomingBillsCents={safeToSpend.upcomingBillsCents}
              daysLeft={safeToSpend.daysLeft}
              nextPaydayIso={safeToSpend.nextPaydayIso}
              ratio={safeToSpend.ratio}
              currency={preferences.currency}
              paydayDay={paydayDay}
              onPaydayChange={(day) => {
                setPaydayDay(day);
                try {
                  localStorage.setItem("ow-payday-day", String(day));
                } catch {}
              }}
              masked={masked}
            />

            {/* Card 6: Compact Financial Gauges */}
            <section className="ow-gauge-grid" aria-label="Financial gauges">
              <StatGauge
                ratio={summary30d.income > 0 ? summary30d.savingsRate : null}
                valueText={summary30d.income > 0 ? `${Math.round(summary30d.savingsRate * 100)}%` : "—"}
                label="30d savings"
                caption={summary30d.income > 0 ? (masked ? "****" : `${formatBalance(summary30d.income - summary30d.spent)} net`) : "No income"}
              />
              <StatGauge
                ratio={summary30d.expenseRatio}
                valueText={`${Math.round(summary30d.expenseRatio * 100)}%`}
                label="30d spent"
                caption={masked ? "****" : `${formatMoney(summary30d.spent)} ${preferences.currency}`}
              />
              {topBudget && (
                <StatGauge
                  ratio={Math.min(1, topBudget.ratio)}
                  valueText={`${topBudget.pct}%`}
                  label={topBudget.title}
                  caption={masked ? "****" : `${formatMoney(topBudget.spent)} / ${formatMoney(topBudget.limit)}`}
                />
              )}
            </section>

            {/* Remaining alerts (if > 1) rendered cleanly without pushing the hero down */}
            {upcomingAlerts.length > 1 && (
              <section aria-label="Additional reminders" style={{ display: "grid", gap: 8 }}>
                {upcomingAlerts.slice(1).map((a) => (
                  <div key={a.key} className="ow-page-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: 14 }}>
                    <Link href={a.href} style={{ textDecoration: "none", color: "var(--ink)", display: "grid", gap: 2, minWidth: 0, flex: "1 1 160px" }}>
                      <strong style={{ fontSize: 13 }}>{a.pillText}</strong>
                      <span className="ow-muted" style={{ fontSize: 12 }}>{a.subtitle}</span>
                    </Link>
                    {a.log && (
                      <button type="button" className="ow-btn ow-btn-secondary" style={{ minHeight: 36, fontSize: 12 }} onClick={a.log}>
                        Log
                      </button>
                    )}
                  </div>
                ))}
              </section>
            )}
          </motion.div>
        </div>
      </main>
      <AppFooter />

      <FloatingDock
        active={expanded ? "records" : "home"}
        onHomeClick={openHomeView}
        onRecordsClick={openRecordsView}
        onNewRecord={() => {
          setEditingRecord(null);
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
          setDraftTemplate(null);
          setEntryOpen(true);
        }}
        onScanReceipt={() => {
          setEditingRecord(null);
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(true);
          setDraftTemplate(null);
          setEntryOpen(true);
        }}
        onVoiceAdd={() => {
          setEditingRecord(null);
          setEntryOpenSms(false);
          setEntryAutoVoice(true);
          setEntryAutoReceipt(false);
          setDraftTemplate(null);
          setEntryOpen(true);
        }}
        onPasteSms={() => {
          setEditingRecord(null);
          setEntryOpenSms(true);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
          setDraftTemplate(null);
          setEntryOpen(true);
        }}
        onUseTemplate={(t) => {
          setEditingRecord(null);
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setDraftTemplate({
            type: t.fields?.Type === "Income" || t.fields?.Type === "Transfer" ? t.fields.Type : "Expense",
            amount: String(t.fields?.Amount || ""),
            account: t.fields?.Account,
            category: t.fields?.Category,
            note: t.fields?.Note || t.title,
          });
          setEntryOpen(true);
        }}
      />

      <RecordEntryDialog
        isOpen={entryOpen}
        onClose={() => {
          setEntryOpen(false);
          setEntryOpenSms(false);
          setEntryAutoVoice(false);
          setEntryAutoReceipt(false);
        }}
        editing={editingRecord}
        initialDraft={draftTemplate}
        initialOpenSms={entryOpenSms}
        autoStartVoice={entryAutoVoice}
        autoStartReceipt={entryAutoReceipt}
        onSaved={(msg) => setStatus(msg)}
      />

      <RecordDetailDialog
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
        onEdit={(r) => {
          setDetailRecord(null);
          setEditingRecord(r);
          setDraftTemplate(null);
          setEntryOpen(true);
        }}
        onStatus={(msg) => setStatus(msg)}
      />
    </>
  );
}
