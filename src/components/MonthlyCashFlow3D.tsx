"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { ShareGraphModal } from "./ShareGraphModal";
import { formatMoney, recordStamp } from "@/lib/storage";
import type { LedgerRecord } from "@/lib/types";

interface MonthBucket {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

const W = 440;
const H = 200;
const PAD = { top: 20, right: 16, bottom: 28, left: 46 };
const DX = 4; // isometric bevel X
const DY = -3; // isometric bevel Y

function compact(n: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n / 100);
}

export function MonthlyCashFlow3D({
  records,
  currency,
  masked = false,
}: {
  records: LedgerRecord[];
  currency: string;
  masked?: boolean;
}) {
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const buckets = useMemo<MonthBucket[]>(() => {
    const now = new Date();
    const out: MonthBucket[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const label = dt.toLocaleDateString("en", { month: "short" });
      out.push({ key, label, income: 0, expense: 0, net: 0 });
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

  const maxVal = useMemo(
    () => Math.max(10000, ...buckets.flatMap((b) => [b.income, b.expense, b.net])),
    [buckets],
  );

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const baseY = PAD.top + innerH;
  const groupW = innerW / buckets.length;
  const barW = Math.min(14, (groupW - 18) / 3);
  const gap = 4;

  const selected = buckets.find((b) => b.key === activeMonth) || null;

  const drawBar3D = (x: number, val: number, frontFill: string, sideFill: string, topFill: string, key: string, delay: number) => {
    const h = val > 0 ? Math.max(4, (val / maxVal) * innerH) : 0;
    if (!h) return null;
    const y = baseY - h;
    return (
      <motion.g
        key={key}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay, ease: [0.2, 0, 0, 1] }}
      >
        <rect x={x} y={y} width={barW} height={h} rx={1.5} fill={frontFill} />
        <polygon points={`${x},${y} ${x + DX},${y + DY} ${x + barW + DX},${y + DY} ${x + barW},${y}`} fill={topFill} />
        <polygon points={`${x + barW},${y} ${x + barW + DX},${y + DY} ${x + barW + DX},${baseY + DY} ${x + barW},${baseY}`} fill={sideFill} />
      </motion.g>
    );
  };

  return (
    <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, font: "600 18px/1.25 var(--heading)", letterSpacing: "-0.02em" }}>
            Monthly Cash Flow
          </h2>
          <span className="ow-muted" style={{ fontSize: 12 }}>
            {selected
              ? `${selected.label}: In ${masked ? "****" : formatMoney(selected.income)} · Out ${masked ? "****" : formatMoney(selected.expense)} · Net ${masked ? "****" : formatMoney(selected.net)} ${currency}`
              : "Income vs. Expense comparison (6 months)"}
          </span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 11, color: "var(--quiet)", flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: "var(--ink)" }} /> Income
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: "color-mix(in srgb, var(--ink) 55%, var(--page))" }} /> Expense
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: "color-mix(in srgb, var(--ink) 26%, var(--page))" }} /> Net
          </span>
          {!masked && (
            <button
              type="button"
              className="ow-icon-btn"
              style={{ minWidth: 32, minHeight: 32 }}
              aria-label="Share Monthly Cash Flow chart"
              title="Share graph"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={15} strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label="3D grouped monthly cash flow chart"
        onPointerLeave={() => setActiveMonth(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = baseY - frac * innerH;
          return (
            <g key={frac}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--rule)" strokeWidth={1} strokeDasharray={frac === 0 ? undefined : "2 3"} />
              <text x={PAD.left - 8} y={y + 3.5} textAnchor="end" style={{ font: "500 10px var(--body)", fill: "var(--quiet)" }}>
                {masked ? "—" : compact(maxVal * frac)}
              </text>
            </g>
          );
        })}

        {buckets.map((b, idx) => {
          const cx = PAD.left + idx * groupW + groupW / 2;
          const totalW = barW * 3 + gap * 2;
          const startX = cx - totalW / 2;
          const dimmed = activeMonth !== null && activeMonth !== b.key;
          return (
            <g
              key={b.key}
              style={{ opacity: dimmed ? 0.42 : 1, transition: "opacity 160ms ease", cursor: "pointer" }}
              onPointerEnter={() => setActiveMonth(b.key)}
              onClick={() => setActiveMonth((cur) => (cur === b.key ? null : b.key))}
            >
              <rect x={PAD.left + idx * groupW} y={PAD.top} width={groupW} height={innerH + 22} fill="transparent" />
              {drawBar3D(
                startX,
                b.income,
                "var(--ink)",
                "color-mix(in srgb, var(--ink) 74%, var(--page))",
                "color-mix(in srgb, var(--ink) 92%, #ffffff)",
                `${b.key}-in`,
                idx * 0.04,
              )}
              {drawBar3D(
                startX + barW + gap,
                b.expense,
                "color-mix(in srgb, var(--ink) 56%, var(--page))",
                "color-mix(in srgb, var(--ink) 40%, var(--page))",
                "color-mix(in srgb, var(--ink) 68%, var(--page))",
                `${b.key}-ex`,
                idx * 0.04 + 0.02,
              )}
              {drawBar3D(
                startX + (barW + gap) * 2,
                b.net,
                "color-mix(in srgb, var(--ink) 28%, var(--page))",
                "color-mix(in srgb, var(--ink) 18%, var(--page))",
                "color-mix(in srgb, var(--ink) 38%, var(--page))",
                `${b.key}-nt`,
                idx * 0.04 + 0.04,
              )}
              <text x={cx} y={H - 8} textAnchor="middle" style={{ font: "500 11px var(--body)", fill: activeMonth === b.key ? "var(--ink)" : "var(--quiet)" }}>
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename="openwalley-cash-flow-3d.png"
        spec={
          shareOpen
            ? {
                heading: formatMoney(buckets.reduce((s, b) => s + b.net, 0), currency),
                subheading: "Monthly Cash Flow · Last 6 months net",
                badge: "Cash flow",
                chart: {
                  kind: "bars3d",
                  buckets: buckets.map((b) => ({ label: b.label, income: b.income, expense: b.expense, net: b.net })),
                  currency,
                },
                rows: [
                  ["Total income", formatMoney(buckets.reduce((s, b) => s + b.income, 0), currency)],
                  ["Total expenses", formatMoney(buckets.reduce((s, b) => s + b.expense, 0), currency)],
                ],
                ariaLabel: "OpenWalley 3D monthly cash flow chart",
              }
            : null
        }
      />
    </section>
  );
}
