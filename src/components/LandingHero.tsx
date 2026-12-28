"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Lock, Moon, ShieldCheck, Star, Sun, WifiOff } from "lucide-react";
import { useAppState } from "./AppProviders";
import { ShaderSilkWave } from "./ShaderSilkWave";
import {
  buildSparklineAreaPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
} from "@/lib/bklit-geometry";
import { APP_VERSION, computeBalances, formatBalance } from "@/lib/storage";

const DEMO_SERIES = [142000, 158000, 151000, 189000, 178000, 233950];
const DEMO_ROWS = [
  { name: "Monthly salary", sub: "Income · Bank", amt: "+95,000 LKR" },
  { name: "Keells groceries", sub: "Groceries · Bank", amt: "−18,500 LKR" },
  { name: "Barista coffee", sub: "Food · Cash", amt: "−1,450 LKR" },
];

export function LandingHero({
  hasLedger,
  onStartTour,
}: {
  hasLedger: boolean;
  onStartTour: () => void;
}) {
  const { dark, toggleTheme, cacheCount, records, preferences } = useAppState();

  const liveTotal = useMemo(() => {
    if (!hasLedger || !records.length) return 23395000;
    const b = computeBalances(records, preferences.accounts);
    return Object.values(b).reduce((a, v) => a + v, 0);
  }, [hasLedger, records, preferences.accounts]);

  const previewChart = useMemo(() => {
    const vals = DEMO_SERIES;
    const dom = computeSparklineDomain(vals);
    const layout = computeSparklineLayout(vals, {
      width: 280,
      height: 110,
      padding: { top: 14, right: 8, bottom: 20, left: 8 },
      domain: [dom[0] - 12000, dom[1] + 10000],
      kind: "point",
    });
    return {
      line: buildSparklineLinePath(layout.points, "monotone"),
      area: buildSparklineAreaPath(layout.points, "monotone", 90),
    };
  }, []);

  const appHref = "/home";

  return (
    <div className="ow-landing">
      <div className="ow-landing-nav-wrap">
        <nav className="ow-landing-nav" aria-label="Landing navigation">
          <Link href="/" className="ow-brand" style={{ fontSize: 17 }}>
            <span className="ow-brand-mark" aria-hidden="true" style={{ width: 22, height: 22 }} />
            <span>OpenWalley</span>
          </Link>
          <div className="ow-landing-links">
            <a href="#features">Features</a>
            <a href="#offline">Offline</a>
            <a href="#open-source">Open Source</a>
            <a href="#changelog">Changelog</a>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <button
              type="button"
              className="ow-icon-btn"
              style={{ minWidth: 36, minHeight: 36 }}
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <Sun size={17} strokeWidth={1.8} /> : <Moon size={17} strokeWidth={1.8} />}
            </button>
            {hasLedger ? (
              <Link
                href={appHref}
                className="ow-btn ow-btn-primary ow-btn-pill"
                style={{ minHeight: 36, paddingInline: 14, fontSize: 13 }}
              >
                Open app
              </Link>
            ) : (
              <button
                type="button"
                className="ow-btn ow-btn-primary ow-btn-pill"
                style={{ minHeight: 36, paddingInline: 14, fontSize: 13 }}
                onClick={onStartTour}
              >
                Open app
              </button>
            )}
          </div>
        </nav>
      </div>

      <section className="ow-landing-hero">
        <ShaderSilkWave />

        <motion.span
          className="ow-landing-eyebrow"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
        >
          Open Source · AGPL-3.0 · Offline-First
        </motion.span>

        <motion.h1
          className="ow-landing-h1"
          initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.38, delay: 0.08, ease: [0.2, 0, 0, 1] }}
        >
          Your money, on your device.
        </motion.h1>

        <motion.p
          className="ow-landing-sub"
          initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.38, delay: 0.16, ease: [0.2, 0, 0, 1] }}
        >
          Track accounts, budgets, receipts, and analytics offline with zero subscriptions and optional encrypted sync.
        </motion.p>

        <motion.div
          className="ow-landing-ctas"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, delay: 0.24, ease: [0.2, 0, 0, 1] }}
        >
          {hasLedger ? (
            <Link href={appHref} className="ow-btn ow-btn-primary ow-btn-pill" style={{ paddingInline: 22 }}>
              Open web app
            </Link>
          ) : (
            <button type="button" className="ow-btn ow-btn-primary ow-btn-pill" style={{ paddingInline: 22 }} onClick={onStartTour}>
              Open web app
            </button>
          )}
          <a
            href="https://github.com/ManuthMethnidu/OpenWalley"
            target="_blank"
            rel="noopener noreferrer"
            className="ow-btn ow-btn-secondary ow-btn-pill"
            style={{ paddingInline: 20 }}
          >
            <Star size={15} strokeWidth={1.8} />
            Star on GitHub
          </a>
        </motion.div>

        <motion.div
          className="ow-landing-preview"
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.48, delay: 0.28, ease: [0.2, 0, 0, 1] }}
          aria-label="OpenWalley interface preview"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, paddingBottom: 10, borderBottom: "1px solid var(--rule)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, font: "650 14px var(--heading)" }}>
              <span className="ow-brand-mark" aria-hidden="true" style={{ width: 16, height: 16 }} />
              OpenWalley
            </span>
            <span className="ow-muted" style={{ fontSize: 12 }}>
              Dashboard · Accounts · Analytics · Budgets
            </span>
          </div>

          <div style={{ display: "grid", gap: 2 }}>
            <span className="ow-muted" style={{ fontSize: 12 }}>Total Net Worth</span>
            <strong className="ow-tabular" style={{ font: "700 30px/1.1 var(--heading)", letterSpacing: "-0.03em" }}>
              {formatBalance(liveTotal, hasLedger ? preferences.currency : "LKR")}
            </strong>
          </div>

          <div className="ow-landing-preview-grid">
            <div className="ow-surface-card" style={{ padding: 14, display: "grid", gap: 6 }}>
              <span style={{ font: "600 12px var(--heading)" }}>Net Worth Over Time</span>
              <svg viewBox="0 0 280 110" style={{ width: "100%", height: "auto", display: "block" }} aria-hidden="true">
                <defs>
                  <linearGradient id="hero-prev-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--ink)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <path d={previewChart.area} fill="url(#hero-prev-grad)" />
                <path d={previewChart.line} fill="none" stroke="var(--ink)" strokeWidth={2.2} strokeLinecap="round" />
                {["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((m, i) => (
                  <text key={m} x={8 + (i * 264) / 5} y={104} textAnchor={i === 0 ? "start" : i === 5 ? "end" : "middle"} style={{ font: "500 9px var(--body)", fill: "var(--quiet)" }}>
                    {m}
                  </text>
                ))}
              </svg>
            </div>

            <div className="ow-surface-card" style={{ padding: 14, display: "grid", gap: 8, alignContent: "center" }}>
              <span style={{ font: "600 12px var(--heading)" }}>Allocation</span>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <svg viewBox="0 0 100 100" style={{ width: 82, height: 82, flex: "none" }} aria-hidden="true">
                  <circle cx="50" cy="50" r="34" fill="none" stroke="var(--rule)" strokeWidth="14" />
                  <circle cx="50" cy="50" r="34" fill="none" stroke="var(--ink)" strokeWidth="14" strokeDasharray="108 106" transform="rotate(-90 50 50)" />
                  <circle cx="50" cy="50" r="34" fill="none" stroke="var(--quiet)" strokeWidth="14" strokeDasharray="58 156" strokeDashoffset="-108" transform="rotate(-90 50 50)" />
                </svg>
                <div style={{ display: "grid", gap: 4, fontSize: 11, color: "var(--quiet)" }}>
                  <span style={{ color: "var(--ink)", fontWeight: 600 }}>● Housing</span>
                  <span>● Groceries</span>
                  <span>● Savings</span>
                  <span>● Travel</span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gap: 2 }}>
            <span className="ow-muted" style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Recent Transactions</span>
            {DEMO_ROWS.map((row) => (
              <div key={row.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid var(--rule)", fontSize: 13 }}>
                <span>
                  <strong>{row.name}</strong> <span className="ow-muted">· {row.sub}</span>
                </span>
                <strong className="ow-tabular">{row.amt}</strong>
              </div>
            ))}
          </div>
        </motion.div>

        <button
          type="button"
          onClick={onStartTour}
          style={{
            position: "relative",
            zIndex: 1,
            background: "none",
            border: 0,
            color: "var(--quiet)",
            textDecoration: "underline",
            textUnderlineOffset: 4,
            cursor: "pointer",
            fontSize: 13,
            minHeight: 36,
          }}
        >
          Replay guided onboarding tour
        </button>
      </section>

      <section id="features" className="ow-landing-features" aria-label="Core capabilities">
        <article id="offline" style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className="ow-clay-icon" style={{ width: 34, height: 34, borderRadius: 9 }}>
              <WifiOff size={16} strokeWidth={1.9} />
            </span>
            <h2 style={{ margin: 0, font: "650 16px var(--heading)" }}>100% Offline PWA</h2>
          </div>
          <p className="ow-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
            Fully functional without internet. Your ledger, receipts, and charts stay stored locally in your device
            {cacheCount ? ` (${cacheCount} files cached)` : ""}.
          </p>
        </article>

        <article id="open-source" style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className="ow-clay-icon" style={{ width: 34, height: 34, borderRadius: 9 }}>
              <Lock size={16} strokeWidth={1.9} />
            </span>
            <h2 style={{ margin: 0, font: "650 16px var(--heading)" }}>Encrypted Sync</h2>
          </div>
          <p className="ow-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
            Optional Google sign-in syncs records across devices, or export password-protected <code>.owbak</code> backups anytime.
          </p>
        </article>

        <article style={{ display: "grid", gap: 8 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className="ow-clay-icon" style={{ width: 34, height: 34, borderRadius: 9 }}>
              <ShieldCheck size={16} strokeWidth={1.9} />
            </span>
            <h2 style={{ margin: 0, font: "650 16px var(--heading)" }}>Zero Tracking · v{APP_VERSION}</h2>
          </div>
          <p className="ow-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
            Open-source AGPL-3.0 code with opt-in analytics only, on-device OCR, and free ECB currency sparklines.{" "}
            <a
              href="https://github.com/ManuthMethnidu/OpenWalley/releases"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--ink)", display: "inline-flex", alignItems: "center", gap: 2 }}
            >
              Releases <ArrowUpRight size={13} />
            </a>
          </p>
        </article>
      </section>

      <section
        id="changelog"
        aria-labelledby="changelog-heading"
        style={{
          maxWidth: 1040,
          width: "100%",
          margin: "0 auto",
          padding: "clamp(28px, 4.5vw, 48px) clamp(16px, 4vw, 32px)",
          borderTop: "1px solid var(--rule)",
          display: "grid",
          gap: 18,
          scrollMarginTop: 88,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <h2 id="changelog-heading" style={{ margin: 0, font: "650 22px var(--heading)", letterSpacing: "-0.02em" }}>
            Changelog
          </h2>
          <a
            href="https://github.com/ManuthMethnidu/OpenWalley/releases"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "var(--quiet)", fontSize: 13, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 3 }}
          >
            All GitHub releases <ArrowUpRight size={13} />
          </a>
        </div>

        <div className="ow-page-card" style={{ display: "grid", gap: 0, padding: "4px 20px" }}>
          {[
            {
              ver: "v2.3",
              tag: "Latest",
              items: "Dock & top-bar Records buttons now expand All records and scroll directly to the list; Home collapses back to the top; iOS CI switched to macos-15.",
            },
            {
              ver: "v2.2",
              tag: "Mobile & layout",
              items: "Dedicated camera capture for APK receipt OCR, native Android voice quick-add (NativeSpeech), zero overflow down to 260px, minus signs on negative balances, seamless single-slice BudgetDonut ring, and scaled StatGauge labels.",
            },
            {
              ver: "v2.1",
              tag: "Native UX",
              items: "Native APK/IPA skips the web landing page, global Back navigation stack for popups and routes, dual safe-area insets, 1-tap Scan receipt shortcuts, and Capacitor Preferences proxy fix.",
            },
            {
              ver: "v2.0",
              tag: "Next.js rebuild",
              items: "Full Next.js 16 + Astryx rebuild with Bento dashboard, floating glass Dock, 3D/Flat BudgetDonut, 112-day heatmap, 3D cash flow, Safe-to-Spend gauge, real graph PNG sharing, offline OCR, SMS parser, bill splitting, FX sparklines, and CSV presets.",
            },
            {
              ver: "v1.0 – v1.4",
              tag: "Foundation",
              items: "Local-first PWA, optional Google sign-in & Neon sync, currency conversion, encrypted .owbak backups, PIN/WebAuthn lock, budgets, planned payments, and Android/iOS builds.",
            },
          ].map((entry, idx, arr) => (
            <div
              key={entry.ver}
              style={{
                display: "grid",
                gap: 4,
                paddingBlock: 14,
                borderBottom: idx < arr.length - 1 ? "1px solid var(--rule)" : "none",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong className="ow-tabular" style={{ font: "650 15px var(--heading)" }}>{entry.ver}</strong>
                <span className="ow-delta-pill">{entry.tag}</span>
              </div>
              <p className="ow-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>{entry.items}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="ow-footer" style={{ paddingBottom: 32 }}>
        <div style={{ display: "grid", gap: 2 }}>
          <strong style={{ font: "650 14px var(--heading)" }}>OpenWalley</strong>
          <span className="ow-muted" style={{ fontSize: 12 }}>Local-first personal finance.</span>
        </div>
        <div className="ow-footer-links">
          <Link href="/cookies">Cookies and privacy</Link>
          <Link href="/system">Design system</Link>
          <a href="https://github.com/ManuthMethnidu/OpenWalley" target="_blank" rel="noopener noreferrer">GitHub</a>
          <span className="ow-muted" style={{ fontSize: 12 }}>© OpenWalley</span>
        </div>
      </footer>
    </div>
  );
}
