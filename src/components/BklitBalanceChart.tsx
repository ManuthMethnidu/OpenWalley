"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { ShareGraphModal } from "./ShareGraphModal";
import type { BalancePoint } from "@/lib/analytics";
import {
  buildSparklineAreaPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
  sparklineIndexAtX,
} from "@/lib/bklit-geometry";

type ChartMode = "Area" | "Gauge";

const W = 400;
const H = 152;
const PAD = { top: 18, right: 12, bottom: 26, left: 12 };

function formatShort(value: number): string {
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatFull(value: number, currency: string, masked: boolean): string {
  if (masked) return "****";
  return `${currency} ${value.toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/* Bklit-inspired ticked radial gauge for period Low → Current → High balance position */
function BklitRadialGauge({
  value,
  min,
  max,
  currency,
  masked,
  change,
  startLabel,
  endLabel,
}: {
  value: number;
  min: number;
  max: number;
  currency: string;
  masked: boolean;
  change: number;
  startLabel: string;
  endLabel: string;
}) {
  const cx = 160;
  const cy = 124;
  const r = 98;
  const startAngle = -120;
  const endAngle = 120;
  const span = endAngle - startAngle;
  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0.5;
  const valueAngle = startAngle + span * ratio;
  const totalTicks = 32;

  const trackPath = describeArc(cx, cy, r, startAngle, endAngle);
  const progressPath = describeArc(cx, cy, r, startAngle, Math.max(startAngle + 0.5, valueAngle));
  const dot = polarToCartesian(cx, cy, r, valueAngle);

  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 6, paddingTop: 4 }}>
      <svg
        viewBox="0 0 320 202"
        style={{ width: "100%", maxWidth: 320, height: "auto", display: "block" }}
        role="img"
        aria-label={`Balance gauge: ${masked ? "hidden" : `${currency} ${value.toLocaleString("en-GB")}`}`}
      >
        {/* Radial ticks (Bklit gauge-chart cadence: major every 8 ticks) */}
        {Array.from({ length: totalTicks + 1 }, (_, i) => {
          const pct = i / totalTicks;
          const angle = startAngle + span * pct;
          const major = i % 8 === 0;
          const active = pct <= ratio + 0.001;
          const p1 = polarToCartesian(cx, cy, r - (major ? 16 : 12), angle);
          const p2 = polarToCartesian(cx, cy, r - 6, angle);
          return (
            <line
              key={i}
              x1={p1.x.toFixed(1)}
              y1={p1.y.toFixed(1)}
              x2={p2.x.toFixed(1)}
              y2={p2.y.toFixed(1)}
              stroke={active ? "var(--ink)" : "var(--rule)"}
              strokeWidth={major ? 2.2 : 1.25}
              strokeLinecap="round"
            />
          );
        })}

        {/* Track arc */}
        <path
          d={trackPath}
          fill="none"
          stroke="var(--surface)"
          strokeWidth={10}
          strokeLinecap="round"
        />

        {/* Animated active arc */}
        <motion.path
          d={progressPath}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={10}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
        />

        {/* Active value beacon */}
        <motion.circle
          cx={dot.x}
          cy={dot.y}
          r={6}
          fill="var(--page)"
          stroke="var(--ink)"
          strokeWidth={3}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, delay: 0.35 }}
        />

        {/* Center figure */}
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          style={{
            font: "650 28px var(--heading)",
            fill: "var(--ink)",
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.03em",
          }}
        >
          {masked ? "****" : formatShort(value)}
        </text>
        <text
          x={cx}
          y={cy + 16}
          textAnchor="middle"
          style={{ font: "500 12px var(--body)", fill: "var(--quiet)" }}
        >
          {masked ? "Balance hidden" : `${Math.round(ratio * 100)}% of range · ${currency}`}
        </text>

        {/* Range labels at arc ends */}
        <text x={74} y={194} textAnchor="middle" style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
          {masked ? "****" : `Low ${formatShort(min)}`}
        </text>
        <text x={246} y={194} textAnchor="middle" style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
          {masked ? "****" : `High ${formatShort(max)}`}
        </text>
      </svg>

      <div
        className="ow-muted ow-tabular"
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          fontSize: 12,
          paddingTop: 6,
          borderTop: "1px solid var(--rule)",
        }}
      >
        <span>{startLabel}</span>
        <strong style={{ color: "var(--ink)", fontWeight: 600 }}>
          {masked ? "Change hidden" : `${change >= 0 ? "+" : "−"}${currency} ${Math.abs(change).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`}
        </strong>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}

export function BklitBalanceChart({
  points,
  currency,
  masked = false,
  initialMode = "Area",
}: {
  points: BalancePoint[];
  currency: string;
  masked?: boolean;
  initialMode?: ChartMode;
}) {
  const uid = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<ChartMode>(initialMode);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const chart = useMemo(() => {
    if (!points.length) return null;
    const values = points.map((p) => p.value);
    const domain = computeSparklineDomain(values);
    const pad = Math.max(1, (domain[1] - domain[0]) * 0.12);
    const paddedDomain: [number, number] = [domain[0] - pad * 0.4, domain[1] + pad * 0.6];
    const layout = computeSparklineLayout(values, {
      width: W,
      height: H,
      padding: PAD,
      domain: paddedDomain,
      kind: "point",
    });
    const linePath = buildSparklineLinePath(layout.points, "monotone");
    const bottomY = H - PAD.bottom;
    const areaPath = buildSparklineAreaPath(layout.points, "monotone", bottomY);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const first = values[0];
    const last = values[values.length - 1];
    const change = last - first;
    const changePct = first !== 0 ? (change / Math.abs(first)) * 100 : null;
    return { layout, linePath, areaPath, bottomY, min, max, last, change, changePct };
  }, [points]);

  if (!points.length || !chart) return null;

  const activeIdx = hoverIdx !== null && hoverIdx < points.length ? hoverIdx : points.length - 1;
  const active = points[activeIdx];
  const pt = chart.layout.points[activeIdx];
  const gradId = `bklit-area-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current || points.length <= 1) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    const idx = sparklineIndexAtX(x, { count: points.length, width: W, padding: PAD, kind: "point" });
    if (idx !== null) setHoverIdx(idx);
  };

  const tooltipLeftPct = pt ? Math.max(14, Math.min(86, (pt.x / W) * 100)) : 50;

  return (
    <figure className="ow-page-card" style={{ margin: 0, display: "grid", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 2 }}>
          <figcaption style={{ font: "600 18px/1.25 var(--heading)", letterSpacing: "-0.02em" }}>
            Balance over time
          </figcaption>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <strong className="ow-tabular" style={{ font: "650 22px/1.2 var(--heading)", letterSpacing: "-0.025em" }}>
              {formatFull(active.value, currency, masked)}
            </strong>
            <span
              className="ow-tabular"
              style={{
                fontSize: 12,
                fontWeight: 550,
                padding: "2px 8px",
                borderRadius: 999,
                background: "var(--surface)",
                color: "var(--ink)",
                border: "1px solid var(--rule)",
              }}
            >
              {masked
                ? "••••"
                : `${chart.change >= 0 ? "+" : "−"}${formatShort(Math.abs(chart.change))}${chart.changePct !== null ? ` (${chart.changePct >= 0 ? "+" : ""}${Math.round(chart.changePct)}%)` : ""}`}
            </span>
          </div>
        </div>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        {/* Shared monochrome segmented control matching Bencho BudgetDonut */}
        <div
          className="bdg-seg"
          role="radiogroup"
          aria-label="Balance chart style"
          style={{
            ["--on" as string]: "var(--ink)",
            ["--sl" as string]: "var(--page)",
            ["--mute" as string]: "var(--quiet)",
          }}
        >
          {(["Area", "Gauge"] as const).map((x) => (
            <button
              key={x}
              type="button"
              role="radio"
              aria-checked={mode === x}
              className="bdg-seg-opt"
              onClick={() => setMode(x)}
            >
              {mode === x && (
                <motion.span
                  layoutId={`${uid}-bklit-mode`}
                  className="bdg-seg-thumb"
                  transition={{ type: "spring", stiffness: 380, damping: 39 }}
                />
              )}
              <span className="bdg-seg-text">{x}</span>
            </button>
          ))}
        </div>
        {!masked && (
          <button
            type="button"
            className="ow-icon-btn"
            style={{ minWidth: 32, minHeight: 32 }}
            aria-label="Share Balance over time graph"
            title="Share graph"
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={15} strokeWidth={1.9} />
          </button>
        )}
        </div>
      </div>

      {mode === "Area" ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div
            style={{ position: "relative", touchAction: "pan-y" }}
            tabIndex={0}
            role="application"
            aria-label="Interactive balance area chart. Use left and right arrow keys to inspect dates."
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                setHoverIdx((i) => Math.max(0, (i ?? points.length - 1) - 1));
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                setHoverIdx((i) => Math.min(points.length - 1, (i ?? points.length - 1) + 1));
              } else if (e.key === "Escape") {
                setHoverIdx(null);
              }
            }}
          >
            {hoverIdx !== null && pt && (
              <div
                className="ow-glass"
                style={{
                  position: "absolute",
                  top: 0,
                  left: `${tooltipLeftPct}%`,
                  transform: "translateX(-50%)",
                  padding: "4px 10px",
                  borderRadius: 8,
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  pointerEvents: "none",
                  zIndex: 2,
                  boxShadow: "var(--ow-shadow-low)",
                }}
              >
                <span className="ow-muted">{active.label}</span>{" "}
                <strong className="ow-tabular">{formatFull(active.value, currency, masked)}</strong>
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              style={{ width: "100%", height: "auto", display: "block", cursor: points.length > 1 ? "crosshair" : "default" }}
              onPointerMove={handlePointer}
              onPointerDown={handlePointer}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="var(--ink)" stopOpacity={0.01} />
                </linearGradient>
              </defs>

              {/* Dashed horizontal reference grid */}
              {[0.2, 0.55, 0.9].map((frac, i) => {
                const y = PAD.top + (chart.bottomY - PAD.top) * frac;
                return (
                  <line
                    key={i}
                    x1={PAD.left}
                    x2={W - PAD.right}
                    y1={y}
                    y2={y}
                    stroke="var(--rule)"
                    strokeWidth={1}
                    strokeDasharray={i === 2 ? undefined : "3 4"}
                  />
                );
              })}

              {/* Smooth Bklit curveMonotoneX area fill */}
              <motion.path
                d={chart.areaPath}
                fill={`url(#${gradId})`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
              />

              {/* Smooth Bklit curveMonotoneX stroke */}
              <motion.path
                d={chart.linePath}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, ease: [0.2, 0, 0, 1] }}
              />

              {/* Active crosshair + halo point */}
              {pt && (
                <g>
                  <line
                    x1={pt.x}
                    x2={pt.x}
                    y1={PAD.top}
                    y2={chart.bottomY}
                    stroke="var(--card-edge)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <circle cx={pt.x} cy={pt.y} r={8} fill="var(--ink)" opacity={0.12} />
                  <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--page)" stroke="var(--ink)" strokeWidth={2.5} />
                </g>
              )}

              {/* X-axis start / end labels */}
              <text x={PAD.left} y={H - 6} style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
                {points[0].label}
              </text>
              <text x={W - PAD.right} y={H - 6} textAnchor="end" style={{ font: "500 11px var(--body)", fill: "var(--quiet)" }}>
                {points[points.length - 1].label}
              </text>
            </svg>
          </div>

          <div
            className="ow-muted ow-tabular"
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 12,
              paddingTop: 8,
              borderTop: "1px solid var(--rule)",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span>Low {masked ? "****" : formatFull(chart.min, currency, false)}</span>
            <span>{active.label}</span>
            <span>High {masked ? "****" : formatFull(chart.max, currency, false)}</span>
          </div>
        </div>
      ) : (
        <BklitRadialGauge
          value={chart.last}
          min={chart.min}
          max={chart.max}
          currency={currency}
          masked={masked}
          change={chart.change}
          startLabel={points[0].label}
          endLabel={points[points.length - 1].label}
        />
      )}
      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename="openwalley-balance-chart.png"
        spec={
          shareOpen
            ? {
                heading: formatFull(chart.last, currency, false),
                subheading: `Balance over time · ${points[0].label} – ${points[points.length - 1].label}`,
                badge: "Balance",
                chart: {
                  kind: "area",
                  values: points.map((p) => p.value),
                  startLabel: points[0].label,
                  endLabel: points[points.length - 1].label,
                  lowLabel: `Low ${formatFull(chart.min, currency, false)}`,
                  highLabel: `High ${formatFull(chart.max, currency, false)}`,
                },
                rows: [
                  ["Change", `${chart.change >= 0 ? "+" : "−"}${currency} ${Math.abs(chart.change).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`],
                  ["High", formatFull(chart.max, currency, false)],
                  ["Low", formatFull(chart.min, currency, false)],
                ],
                ariaLabel: "OpenWalley balance over time chart",
              }
            : null
        }
      />
    </figure>
  );
}
