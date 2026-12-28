"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppFooter, AppHeader } from "@/components/AppHeader";

export default function NotFoundPage() {
  const [path, setPath] = useState("");
  useEffect(() => {
    setPath(location.pathname);
  }, []);

  return (
    <>
      <AppHeader showLock={false} />
      <main className="ow-main ow-main-narrow" style={{ display: "grid", alignContent: "center", gap: 16 }}>
        <p className="ow-muted" style={{ margin: 0, fontSize: 14 }}>404</p>
        <h1 style={{ margin: 0, font: "650 clamp(32px, 6vw, 48px)/1.08 var(--heading)", letterSpacing: "-0.035em" }}>Page not found</h1>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          The address <code style={{ fontFamily: "ui-monospace, monospace" }}>{path || "requested"}</code> does not exist in this OpenWalley build.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
          <Link href="/home" className="ow-btn ow-btn-primary">Go to Home</Link>
          <Link href="/screens#menu" className="ow-btn ow-btn-secondary">Open Menu</Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}
