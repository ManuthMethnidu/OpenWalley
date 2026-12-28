"use client";

import React from "react";
import { motion } from "framer-motion";

export function StatGauge({
  ratio,
  valueText,
  label,
  caption,
}: {
  ratio: number | null;
  valueText: string;
  label: string;
  caption: string;
}) {
  const r = 44;
  const cx = 56;
  const cy = 54;
  const arc = Math.PI * r;
  const clamped = ratio === null ? 0 : Math.max(0, Math.min(1, ratio));
  const offset = arc * (1 - clamped);
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;

  const fontSize = valueText.length > 6 ? 12 : valueText.length > 5 ? 14 : 18;
  return (
    <div className="ow-gauge-card">
      <svg viewBox="0 0 112 64" style={{ width: "100%", maxWidth: 124, height: "auto" }} role="img" aria-label={`${label}: ${valueText}`}>
        <path d={d} fill="none" stroke="var(--rule)" strokeWidth={9} strokeLinecap="round" />
        <motion.path
          d={d}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={arc}
          initial={{ strokeDashoffset: arc }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
        />
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          style={{ font: `650 ${fontSize}px var(--heading)`, fill: "var(--ink)", fontVariantNumeric: "tabular-nums" }}
        >
          {valueText}
        </text>
      </svg>
      <span style={{ fontSize: 13, fontWeight: 550, color: "var(--ink)" }}>{label}</span>
      <span className="ow-muted ow-tabular" style={{ fontSize: 12 }}>{caption}</span>
    </div>
  );
}
