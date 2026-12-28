"use client";

import React from "react";
import { motion } from "framer-motion";
import { formatMoney } from "@/lib/storage";

const TICK_COUNT = 33;
const START_ANGLE = -180;
const END_ANGLE = 0;
const RADIUS = 88;
const CX = 130;
const CY = 112;

function polar(angleDeg: number, r: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
}

/* Concept 1 wide semi-circular ticked Safe-to-Spend radial gauge */
export function SafeToSpendCard({
  dailyAllowanceCents,
  disposableCents,
  upcomingBillsCents,
  daysLeft,
  nextPaydayIso,
  ratio,
  currency,
  paydayDay,
  onPaydayChange,
  masked,
}: {
  dailyAllowanceCents: number;
  disposableCents: number;
  upcomingBillsCents: number;
  daysLeft: number;
  nextPaydayIso: string;
  ratio: number;
  currency: string;
  paydayDay: number;
  onPaydayChange: (day: number) => void;
  masked: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const activeTicks = Math.round(clamped * (TICK_COUNT - 1));
  const overCommitted = disposableCents < 0;

  return (
    <section className="ow-page-card" aria-labelledby="safe-spend-title" style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div>
          <h3 id="safe-spend-title" style={{ margin: 0, font: "600 18px/1.25 var(--heading)", letterSpacing: "-0.02em" }}>
            Safe to spend
          </h3>
          <span className="ow-muted" style={{ fontSize: 12 }}>
            Daily budget guide · {daysLeft} {daysLeft === 1 ? "day" : "days"} to payday ({nextPaydayIso})
          </span>
        </div>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--quiet)" }}>
          <span>Payday</span>
          <select
            className="ow-select"
            aria-label="Payday of month"
            value={paydayDay}
            onChange={(e) => onPaydayChange(Number(e.target.value))}
            style={{ width: "auto", minHeight: 34, padding: "4px 8px", fontSize: 12 }}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: "grid", justifyItems: "center" }}>
        <svg viewBox="0 0 260 138" style={{ width: "100%", maxWidth: 290, height: "auto", display: "block" }} role="img" aria-label={`Safe to spend ratio ${Math.round(clamped * 100)} percent`}>
          {Array.from({ length: TICK_COUNT }, (_, i) => {
            const pct = i / (TICK_COUNT - 1);
            const deg = START_ANGLE + pct * (END_ANGLE - START_ANGLE);
            const major = i % 4 === 0;
            const p1 = polar(deg, RADIUS - (major ? 16 : 10));
            const p2 = polar(deg, RADIUS);
            const active = i <= activeTicks && clamped > 0;
            return (
              <motion.line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={active ? (overCommitted ? "var(--danger)" : "var(--ink)") : "var(--rule)"}
                strokeWidth={major ? 2.4 : 1.5}
                strokeLinecap="round"
                initial={{ opacity: 0.25 }}
                animate={{ opacity: active ? 1 : 0.65 }}
                transition={{ duration: 0.22, delay: i * 0.006 }}
              />
            );
          })}
          <text
            x={CX}
            y={CY - 22}
            textAnchor="middle"
            style={{
              font: "700 34px var(--heading)",
              fill: overCommitted ? "var(--danger)" : "var(--ink)",
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "-0.03em",
            }}
          >
            {masked ? "****" : `${Math.round(clamped * 100)}%`}
          </text>
          <rect x={CX - 76} y={CY - 11} width={152} height={24} rx={12} fill="var(--surface)" stroke="var(--rule)" strokeWidth={1} />
          <text
            x={CX}
            y={CY + 5}
            textAnchor="middle"
            style={{ font: "600 11px var(--body)", fill: "var(--ink)", fontVariantNumeric: "tabular-nums" }}
          >
            {masked ? "**** / day" : `${currency} ${overCommitted ? "−" : ""}${formatMoney(Math.abs(dailyAllowanceCents))}/day`}
          </text>
          <text x={32} y={CY + 18} textAnchor="middle" style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
            0%
          </text>
          <text x={228} y={CY + 18} textAnchor="middle" style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
            100%
          </text>
        </svg>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, borderTop: "1px solid var(--rule)", paddingTop: 10, fontSize: 12 }}>
        <div style={{ display: "grid", gap: 2 }}>
          <span className="ow-muted">Bills before payday</span>
          <strong className="ow-tabular" style={{ fontSize: 13, whiteSpace: "nowrap" }}>
            {masked ? "****" : formatMoney(upcomingBillsCents, currency)}
          </strong>
        </div>
        <div style={{ display: "grid", gap: 2, textAlign: "right" }}>
          <span className="ow-muted">Total disposable</span>
          <strong className="ow-tabular" style={{ fontSize: 13, whiteSpace: "nowrap", color: overCommitted ? "var(--danger)" : "var(--ink)" }}>
            {masked ? "****" : `${overCommitted ? "−" : ""}${formatMoney(Math.abs(disposableCents), currency)}`}
          </strong>
        </div>
      </div>
    </section>
  );
}
