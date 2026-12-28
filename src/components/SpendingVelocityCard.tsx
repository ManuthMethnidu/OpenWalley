"use client";

import React, { useId, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { ShareGraphModal } from "./ShareGraphModal";
import {
  buildSparklineAreaPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
  sparklineIndexAtX,
} from "@/lib/bklit-geometry";
import { formatMoney, localIsoDate, recordStamp } from "@/lib/storage";
import type { LedgerRecord } from "@/lib/types";

const W = 420;
const H = 122;
const PAD = { top: 24, right: 10, bottom: 16, left: 10 };

export function SpendingVelocityCard({
  records,
  deltas,
  currency,
  masked = false,
}: {
  records: LedgerRecord[];
  deltas: { name: string; current: number; previous: number; delta: number }[];
  currency: string;
  masked?: boolean;
}) {
  const uid = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const series = useMemo(() => {
    const today = localIsoDate();
    const endMs = Date.parse(`${today}T00:00:00Z`);
    const map = new Map<string, number>();
    for (const r of records) {
      if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
      const d = recordStamp(r).slice(0, 10);
      map.set(d, (map.get(d) || 0) + Math.abs(r.cents));
    }
    const pts: { date: string; cents: number }[] = [];
    let running = 0;
    for (let i = 29; i >= 0; i--) {
      const iso = new Date(endMs - i * 86400000).toISOString().slice(0, 10);
      running += map.get(iso) || 0;
      pts.push({ date: iso, cents: running });
    }
    return pts;
  }, [records]);

  const geom = useMemo(() => {
    const vals = series.map((s) => s.cents / 100);
    const domain = computeSparklineDomain(vals);
    const span = Math.max(10, domain[1] - domain[0]);
    const layout = computeSparklineLayout(vals, {
      width: W,
      height: H,
      padding: PAD,
      domain: [0, domain[1] + span * 0.14],
      kind: "point",
    });
    const linePath = buildSparklineLinePath(layout.points, "monotone");
    const areaPath = buildSparklineAreaPath(layout.points, "monotone", H - PAD.bottom);
    return { layout, linePath, areaPath };
  }, [series]);

  const activeIdx = hoverIdx !== null ? hoverIdx : series.length - 1;
  const active = series[activeIdx];
  const pt = geom.layout.points[activeIdx];
  const gradId = `vel-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const onPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    const idx = sparklineIndexAtX(x, { count: series.length, width: W, padding: PAD, kind: "point" });
    if (idx !== null) setHoverIdx(idx);
  };

  return (
    <section className="ow-page-card" style={{ display: "grid", gap: 12, alignContent: "space-between" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <div>
          <h2 style={{ margin: 0, font: "600 18px/1.25 var(--heading)", letterSpacing: "-0.02em" }}>
            Spending Velocity
          </h2>
          <span className="ow-muted" style={{ fontSize: 12 }}>
            Cumulative 30-day spend
          </span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {active && (
            <span className="ow-delta-pill">
              {masked ? "****" : formatMoney(active.cents, currency)}
            </span>
          )}
          {!masked && (
            <button
              type="button"
              className="ow-icon-btn"
              style={{ minWidth: 32, minHeight: 32 }}
              aria-label="Share Spending Velocity graph"
              title="Share graph"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={15} strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>

      <div style={{ position: "relative" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair" }}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Spending velocity curve over the last 30 days"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--ink)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <path d={geom.areaPath} fill={`url(#${gradId})`} />
          <motion.path
            d={geom.linePath}
            fill="none"
            stroke="var(--ink)"
            strokeWidth={2}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
          />
          {pt && (
            <g>
              <line x1={pt.x} x2={pt.x} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--card-edge)" strokeDasharray="3 3" />
              <circle cx={pt.x} cy={pt.y} r={4.5} fill="var(--page)" stroke="var(--ink)" strokeWidth={2.4} />
              <text x={Math.min(W - 44, Math.max(44, pt.x))} y={H - 2} textAnchor="middle" style={{ font: "500 10px var(--body)", fill: "var(--quiet)" }}>
                {activeIdx === series.length - 1 ? "Today" : active?.date.slice(5)}
              </text>
            </g>
          )}
        </svg>
      </div>

      {deltas.length > 0 && (
        <div style={{ borderTop: "1px solid var(--rule)", paddingTop: 10, display: "grid", gap: 6 }}>
          <span className="ow-muted" style={{ fontSize: 12, fontWeight: 600 }}>Spending vs last month</span>
          {deltas.slice(0, 4).map((d) => (
            <div key={d.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--ink)" }} />
                {d.name}
              </span>
              <strong className="ow-tabular">
                {masked ? "****" : `${d.delta >= 0 ? "+" : "−"}${formatMoney(Math.abs(d.delta), currency)}`}
              </strong>
            </div>
          ))}
        </div>
      )}
      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename="openwalley-spending-velocity.png"
        spec={
          shareOpen
            ? {
                heading: formatMoney(series[series.length - 1]?.cents || 0, currency),
                subheading: "Spending Velocity · Cumulative 30 days",
                badge: "Velocity",
                chart: {
                  kind: "area",
                  values: series.map((s) => s.cents / 100),
                  startLabel: series[0]?.date.slice(5) || "",
                  endLabel: "Today",
                  lowLabel: `Start ${formatMoney(series[0]?.cents || 0, currency)}`,
                  highLabel: `Total ${formatMoney(series[series.length - 1]?.cents || 0, currency)}`,
                },
                rows: deltas.slice(0, 3).map((d) => [d.name, `${d.delta >= 0 ? "+" : "−"}${formatMoney(Math.abs(d.delta), currency)}`]),
                ariaLabel: "OpenWalley spending velocity graph",
              }
            : null
        }
      />
    </section>
  );
}
