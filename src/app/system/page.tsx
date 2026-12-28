"use client";

import React from "react";
import Link from "next/link";
import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { AppFooter, AppHeader } from "@/components/AppHeader";
import { BklitBalanceChart } from "@/components/BklitBalanceChart";
import { BudgetDonut } from "@/components/BudgetDonut";
import { GlassSurface } from "@/components/GlassSurface";
import { RollingMoney } from "@/components/RollingMoney";
import { StatGauge } from "@/components/StatGauge";

const SAMPLE_POINTS = [
  { date: "2026-12-01", label: "1 Dec", value: 120000 },
  { date: "2026-12-08", label: "8 Dec", value: 114500 },
  { date: "2026-12-15", label: "15 Dec", value: 149200 },
  { date: "2026-12-22", label: "22 Dec", value: 141800 },
  { date: "2026-12-28", label: "28 Dec", value: 143950 },
];

export default function SystemPage() {
  return (
    <>
      <AppHeader />
      <main className="ow-main" style={{ display: "grid", gap: 32 }}>
        <div style={{ display: "grid", gap: 10 }}>
          <Link href="/home" style={{ color: "var(--quiet)", minHeight: 44, display: "inline-flex", alignItems: "center" }}>
            ‹ Back to Home
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, font: "650 clamp(32px, 5vw, 44px)/1.08 var(--heading)" }}>Design system</h1>
            <Badge label="Astryx Neutral + Bencho" />
          </div>
          <p className="ow-muted ow-pretty" style={{ margin: 0, maxWidth: "60ch", lineHeight: 1.55 }}>
            Powered by Next.js 16, React 19, Astryx Neutral theme, Framer Motion, Number Flow, Bklit sparklines, GlassSurface, and Bencho’s interactive Budget Donut.
          </p>
        </div>

        <section style={{ display: "grid", gap: 14 }}>
          <h2 style={{ margin: 0, font: "650 24px var(--heading)" }}>Surfaces, elevation &amp; glass</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <Card elevation="low" variant="muted" padding={4}>
              <strong>Low elevation</strong>
              <p className="ow-muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Account cards &amp; gauges</p>
            </Card>
            <GlassSurface style={{ padding: 16 }}>
              <strong>Glass surface</strong>
              <p className="ow-muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Sticky masthead &amp; popovers</p>
            </GlassSurface>
            <Card elevation="high" padding={4}>
              <strong>High elevation</strong>
              <p className="ow-muted" style={{ margin: "6px 0 0", fontSize: 14 }}>Dialogs &amp; sheets</p>
            </Card>
          </div>
        </section>

        <section style={{ display: "grid", gap: 14 }}>
          <h2 style={{ margin: 0, font: "650 24px var(--heading)" }}>Interactive components</h2>
          <div className="ow-home-grid">
            <BudgetDonut title="Budget donut (Bencho)" currency="LKR" tone="Mono" />
            <div style={{ display: "grid", gap: 16 }}>
              <div className="ow-surface-card">
                <span className="ow-muted" style={{ fontSize: 13 }}>Number Flow display</span>
                <div className="ow-display-balance" style={{ fontSize: 44, marginTop: 6 }}>
                  <RollingMoney cents={14395000} currency="LKR" />
                </div>
              </div>
              <div className="ow-gauge-grid">
                <StatGauge ratio={0.68} valueText="68%" label="Savings" caption="30d pace" />
                <StatGauge ratio={0.42} valueText="42%" label="Budget" caption="Food limit" />
              </div>
              <BklitBalanceChart points={SAMPLE_POINTS} currency="LKR" />
            </div>
          </div>
        </section>
      </main>
      <AppFooter />
    </>
  );
}
