"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import NumberFlow from "@number-flow/react";

const EASE = [0.2, 0, 0, 1] as const;

export function RollingMoney({
  cents,
  currency,
  masked = false,
  className = "",
}: {
  cents: number;
  currency?: string;
  masked?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`ow-tabular ${className}`}
      style={{
        display: "inline-grid",
        alignItems: "baseline",
        minHeight: "1.06em",
        overflow: "visible",
      }}
    >
      <AnimatePresence initial={false}>
        {masked ? (
          <motion.span
            key="masked"
            data-privacy="true"
            aria-label="Amount hidden"
            initial={{ opacity: 0, filter: "blur(8px)", y: 6 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={{ opacity: 0, filter: "blur(8px)", y: -6 }}
            transition={{ duration: 0.22, ease: EASE }}
            style={{
              gridArea: "1 / 1",
              display: "inline-flex",
              alignItems: "center",
              letterSpacing: "0.08em",
              whiteSpace: "nowrap",
            }}
          >
            {["*", "*", "*", "*"].map((ch, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 10, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.26,
                  delay: i * 0.035,
                  ease: [0.34, 1.35, 0.64, 1],
                }}
                style={{ display: "inline-block" }}
              >
                {ch}
              </motion.span>
            ))}
          </motion.span>
        ) : (
          <motion.span
            key="visible"
            initial={{ opacity: 0, filter: "blur(8px)", y: -6 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={{ opacity: 0, filter: "blur(8px)", y: 6 }}
            transition={{ duration: 0.24, ease: EASE }}
            style={{
              gridArea: "1 / 1",
              display: "inline-flex",
              alignItems: "baseline",
              gap: "0.28em",
              whiteSpace: "nowrap",
            }}
          >
            <NumberFlow
              value={cents / 100}
              format={{
                minimumFractionDigits: Math.abs(cents) % 100 ? 2 : 0,
                maximumFractionDigits: 2,
              }}
            />
            {currency && (
              <span style={{ fontSize: "0.34em", fontWeight: 600, letterSpacing: "0.02em" }}>
                {currency}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
