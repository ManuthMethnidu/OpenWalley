"use client";

import React, { useMemo, useState } from "react";
import { Share2 } from "lucide-react";
import { ShareGraphModal } from "./ShareGraphModal";
import { formatMoney, localIsoDate, recordStamp } from "@/lib/storage";
import type { LedgerRecord } from "@/lib/types";

const WEEKS = 16;
const TOTAL_DAYS = WEEKS * 7;

export function DailySpendingHeatmap({
  records,
  currency,
  masked = false,
}: {
  records: LedgerRecord[];
  currency: string;
  masked?: boolean;
}) {
  const [hovered, setHovered] = useState<{ date: string; cents: number } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const data = useMemo(() => {
    const today = localIsoDate();
    const endMs = Date.parse(`${today}T00:00:00Z`);
    const totals = new Map<string, number>();

    for (const r of records) {
      if (r.cents >= 0 || r.destination || r.category === "Opening") continue;
      const d = recordStamp(r).slice(0, 10);
      totals.set(d, (totals.get(d) || 0) + Math.abs(r.cents));
    }

    const cells: { date: string; cents: number; level: number }[] = [];
    let max = 0;
    let sum = 0;
    for (let i = TOTAL_DAYS - 1; i >= 0; i--) {
      const iso = new Date(endMs - i * 86400000).toISOString().slice(0, 10);
      const cents = totals.get(iso) || 0;
      if (cents > max) max = cents;
      sum += cents;
      cells.push({ date: iso, cents, level: 0 });
    }
    for (const c of cells) {
      if (c.cents <= 0 || max <= 0) c.level = 0;
      else {
        const ratio = c.cents / max;
        c.level = ratio >= 0.78 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
      }
    }
    const avg = Math.round(sum / TOTAL_DAYS);
    return { cells, avg, max };
  }, [records]);

  return (
    <section className="ow-page-card" style={{ display: "grid", gap: 14, alignContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, font: "600 18px/1.25 var(--heading)", letterSpacing: "-0.02em" }}>
            Daily Spending
          </h2>
          <span className="ow-muted" style={{ fontSize: 12 }}>
            {hovered
              ? `${hovered.date} · ${masked ? "****" : formatMoney(hovered.cents, currency)}`
              : `Heatmap activity over last ${TOTAL_DAYS} days`}
          </span>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <div className="ow-tabular" style={{ fontSize: 13 }}>
            <span className="ow-muted">Avg. </span>
            <strong style={{ font: "650 18px var(--heading)" }}>
              {masked ? "****" : formatMoney(data.avg, currency)}
            </strong>
            <span className="ow-muted"> / day</span>
          </div>
          {!masked && (
            <button
              type="button"
              className="ow-icon-btn"
              style={{ minWidth: 32, minHeight: 32 }}
              aria-label="Share Daily Spending heatmap"
              title="Share graph"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={15} strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>

      <div className="ow-heatmap-wrap" onPointerLeave={() => setHovered(null)}>
        <div className="ow-heatmap-labels" aria-hidden="true">
          <span></span>
          <span>Mon</span>
          <span></span>
          <span>Wed</span>
          <span></span>
          <span>Fri</span>
          <span></span>
        </div>
        <div className="ow-heatmap-grid" role="img" aria-label={`Daily spending heatmap for the last ${TOTAL_DAYS} days`}>
          {data.cells.map((c) => (
            <button
              key={c.date}
              type="button"
              className="ow-heatmap-cell"
              data-level={c.level}
              aria-label={`${c.date}: ${masked ? "hidden" : formatMoney(c.cents, currency)}`}
              title={`${c.date} · ${masked ? "****" : formatMoney(c.cents, currency)}`}
              onPointerEnter={() => setHovered(c)}
              onFocus={() => setHovered(c)}
              onClick={() => setHovered(c)}
            />
          ))}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 6, fontSize: 11, color: "var(--quiet)" }}>
        <span>Low</span>
        {[0, 1, 2, 3, 4].map((lv) => (
          <span
            key={lv}
            className="ow-heatmap-cell"
            data-level={lv}
            style={{ width: 11, height: 11, cursor: "default", pointerEvents: "none" }}
            aria-hidden="true"
          />
        ))}
        <span>High</span>
      </div>
      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename="openwalley-spending-heatmap.png"
        spec={
          shareOpen
            ? {
                heading: `${formatMoney(data.avg, currency)} / day`,
                subheading: `Daily Spending Heatmap · Last ${TOTAL_DAYS} days`,
                badge: "Heatmap",
                chart: {
                  kind: "heatmap",
                  levels: data.cells.map((c) => c.level),
                  avgLabel: `Avg. ${formatMoney(data.avg, currency)} / day`,
                },
                rows: [
                  ["Peak day", formatMoney(data.max, currency)],
                  ["Total days", `${TOTAL_DAYS} days`],
                ],
                ariaLabel: "OpenWalley daily spending heatmap",
              }
            : null
        }
      />
    </section>
  );
}
