"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  buildSparklineAreaPath,
  buildSparklineLinePath,
  computeSparklineDomain,
  computeSparklineLayout,
} from "@/lib/bklit-geometry";

const W = 380;
const H = 104;
const PAD = { top: 12, right: 10, bottom: 22, left: 10 };

export function FxHistorySparkline({ base, target }: { base: string; target: string }) {
  const uid = useId();
  const [days, setDays] = useState<30 | 90 | 365>(30);
  const [points, setPoints] = useState<{ date: string; rate: number }[]>([]);
  const [status, setStatus] = useState("Loading history…");

  useEffect(() => {
    if (!base || !target || base === target) {
      setPoints([]);
      setStatus("Choose two different currencies.");
      return;
    }
    let alive = true;
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    const sIso = start.toISOString().slice(0, 10);
    const eIso = end.toISOString().slice(0, 10);
    const cacheKey = `ow-fx-hist-${base}-${target}-${days}`;

    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached?.savedAt && Date.now() - cached.savedAt < 6 * 3600000 && Array.isArray(cached.points) && cached.points.length) {
        setPoints(cached.points);
        setStatus(`ECB historical rates · ${cached.points.length} days (cached)`);
        return;
      }
    } catch {}

    setStatus("Loading ECB history…");
    fetch(`https://api.frankfurter.dev/v1/${sIso}..${eIso}?base=${encodeURIComponent(base)}&symbols=${encodeURIComponent(target)}`, {
      signal: AbortSignal.timeout(6000),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!alive) return;
        const rows = Object.entries(data?.rates || {})
          .map(([date, map]: [string, any]) => ({ date, rate: Number(map?.[target]) }))
          .filter((p) => Number.isFinite(p.rate) && p.rate > 0)
          .sort((a, b) => a.date.localeCompare(b.date));
        if (!rows.length) {
          setPoints([]);
          setStatus(`Frankfurter (ECB) does not publish ${base}/${target} history. Use USD/EUR/GBP/JPY/INR for trendlines.`);
          return;
        }
        setPoints(rows);
        setStatus(`Frankfurter (ECB) · ${rows[0].date} to ${rows[rows.length - 1].date}`);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), points: rows }));
        } catch {}
      })
      .catch(() => {
        if (!alive) return;
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
          if (Array.isArray(cached?.points) && cached.points.length) {
            setPoints(cached.points);
            setStatus("Offline · showing last cached trend");
            return;
          }
        } catch {}
        setPoints([]);
        setStatus(`Historical trend unavailable for ${base}/${target} right now (ECB supports major currencies like USD, EUR, GBP, JPY, INR).`);
      });

    return () => {
      alive = false;
    };
  }, [base, target, days]);

  const geom = useMemo(() => {
    if (points.length < 2) return null;
    const vals = points.map((p) => p.rate);
    const domain = computeSparklineDomain(vals);
    const pad = (domain[1] - domain[0]) * 0.14 || 0.01;
    const layout = computeSparklineLayout(vals, {
      width: W,
      height: H,
      padding: PAD,
      domain: [domain[0] - pad, domain[1] + pad],
      kind: "point",
    });
    const linePath = buildSparklineLinePath(layout.points, "monotone");
    const areaPath = buildSparklineAreaPath(layout.points, "monotone", H - PAD.bottom);
    const changePct = ((vals[vals.length - 1] - vals[0]) / vals[0]) * 100;
    return { linePath, areaPath, changePct, min: Math.min(...vals), max: Math.max(...vals), last: vals[vals.length - 1] };
  }, [points]);

  const gradId = `fx-grad-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <strong style={{ font: "650 16px var(--heading)" }}>
          {base} / {target} trend
        </strong>
        <div style={{ display: "flex", gap: 4 }}>
          {([30, 90, 365] as const).map((d) => (
            <button key={d} type="button" className="ow-chip" style={{ minHeight: 32, paddingInline: 10, fontSize: 12 }} aria-pressed={days === d} onClick={() => setDays(d)}>
              {d === 365 ? "1y" : `${d}d`}
            </button>
          ))}
        </div>
      </div>

      {geom ? (
        <>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <strong className="ow-tabular" style={{ font: "650 20px var(--heading)" }}>
              {geom.last.toLocaleString("en", { maximumSignificantDigits: 5 })}
            </strong>
            <span className="ow-muted ow-tabular" style={{ fontSize: 12 }}>
              {geom.changePct >= 0 ? "+" : "−"}{Math.abs(geom.changePct).toFixed(2)}% over {days === 365 ? "1y" : `${days}d`}
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label={`${base} to ${target} historical chart`}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--ink)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--ink)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <path d={geom.areaPath} fill={`url(#${gradId})`} />
            <motion.path d={geom.linePath} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
            <text x={PAD.left} y={H - 6} style={{ font: "500 10px var(--body)", fill: "var(--quiet)" }}>{points[0].date}</text>
            <text x={W - PAD.right} y={H - 6} textAnchor="end" style={{ font: "500 10px var(--body)", fill: "var(--quiet)" }}>{points[points.length - 1].date}</text>
          </svg>
        </>
      ) : null}

      <p className="ow-muted" style={{ margin: 0, fontSize: 12 }}>{status}</p>
    </section>
  );
}
