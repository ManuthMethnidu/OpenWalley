"use client";

import React from "react";
import Link from "next/link";
import { Switch } from "@astryxdesign/core/Switch";
import { AppFooter, AppHeader } from "@/components/AppHeader";
import { useAppState } from "@/components/AppProviders";

export default function CookiesPage() {
  const { usageConsent, setUsageConsent } = useAppState();
  return (
    <>
      <AppHeader />
      <main className="ow-main ow-main-narrow" style={{ display: "grid", gap: 18 }}>
        <Link href="/home" style={{ color: "var(--quiet)", minHeight: 44, display: "inline-flex", alignItems: "center" }}>
          ‹ Back to Home
        </Link>
        <h1 style={{ margin: 0, font: "650 34px/1.1 var(--heading)" }}>Cookies and privacy</h1>
        <p className="ow-pretty" style={{ margin: 0, lineHeight: 1.6 }}>
          Hosted sign-in uses one session cookie for up to seven days. Signing out revokes the session and expires its cookie. Local ledgers, receipt photos, and preferences stay on this device.
        </p>
        <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>Optional usage counts</h2>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.6 }}>
          If you opt in, the server counts successful hosted signups and ledger uploads by calendar day, and the web app loads Vercel Web Analytics. These counters contain no account identifiers, records, or amounts.
        </p>
        <div className="ow-page-card">
          <Switch
            label="Allow anonymous usage counts on this device"
            value={usageConsent}
            onChange={(checked) => setUsageConsent(checked)}
          />
        </div>
      </main>
      <AppFooter />
    </>
  );
}
