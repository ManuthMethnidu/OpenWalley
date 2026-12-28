"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, LockOpen, Menu, Moon, Sun } from "lucide-react";
import { APP_VERSION } from "@/lib/storage";
import { useAppState } from "./AppProviders";

function navigateScreens(e: React.MouseEvent, targetHash: string) {
  if (typeof window !== "undefined" && (location.pathname === "/screens" || location.pathname === "/screens.html")) {
    e.preventDefault();
    location.hash = targetHash;
    window.dispatchEvent(new Event("hashchange"));
  }
}

export function AppHeader({
  showMenu = true,
  showLock = true,
  showTheme = true,
  brandHref = "/home",
}: {
  showMenu?: boolean;
  showLock?: boolean;
  showTheme?: boolean;
  brandHref?: string;
}) {
  const { dark, toggleTheme, masked, setMasked } = useAppState();
  const [active, setActive] = useState("home");

  useEffect(() => {
    const sync = () => {
      const p = location.pathname;
      const h = location.hash;
      const qs = new URLSearchParams(location.search);
      if (p.startsWith("/home")) setActive(qs.get("view") === "records" || h === "#records" ? "records" : "home");
      else if (p.startsWith("/screens")) {
        const id = Number(h.replace(/^#/, ""));
        if (id >= 114 && id <= 117) setActive("budgets");
        else if (id >= 127 && id <= 152) setActive("stats");
        else setActive("");
      } else {
        setActive("");
      }
    };
    sync();
    const onShowRecords = () => setActive("records");
    const onShowHome = () => setActive("home");
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    window.addEventListener("ow:show-records", onShowRecords);
    window.addEventListener("ow:show-home", onShowHome);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
      window.removeEventListener("ow:show-records", onShowRecords);
      window.removeEventListener("ow:show-home", onShowHome);
    };
  }, []);

  const navItems = [
    { key: "home", label: "Home", href: "/home" },
    { key: "records", label: "Records", href: "/home?view=records" },
    { key: "budgets", label: "Budgets", href: "/screens#114", hash: "114" },
    { key: "stats", label: "Stats", href: "/screens#140", hash: "140" },
  ];

  return (
    <header className="ow-header">
      <div className="ow-header-inner">
        <Link href={brandHref} className="ow-brand" aria-label="OpenWalley Home">
          <span className="ow-brand-mark" aria-hidden="true" />
          <span>OpenWalley</span>
        </Link>

        <nav className="ow-pill-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="ow-pill-link"
              aria-current={active === item.key ? "page" : undefined}
              onClick={(e) => {
                if (item.hash) navigateScreens(e, item.hash);
                else if (
                  typeof window !== "undefined" &&
                  (location.pathname === "/home" || location.pathname === "/home.html") &&
                  (item.key === "records" || item.key === "home")
                ) {
                  e.preventDefault();
                  window.dispatchEvent(new CustomEvent(item.key === "records" ? "ow:show-records" : "ow:show-home"));
                }
                setActive(item.key);
              }}
            >
              {active === item.key && (
                <motion.span
                  layoutId="ow-nav-pill"
                  className="ow-pill-bg"
                  transition={{ type: "spring", duration: 0.38, bounce: 0 }}
                />
              )}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ow-header-actions">
          {showTheme && (
            <button
              type="button"
              className="ow-icon-btn"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Light mode" : "Dark mode"}
            >
              {dark ? <Sun size={18} strokeWidth={1.8} /> : <Moon size={18} strokeWidth={1.8} />}
            </button>
          )}
          {showLock && (
            <motion.button
              type="button"
              className="ow-icon-btn amount-lock"
              aria-pressed={masked}
              aria-label={masked ? "Show amounts" : "Hide amounts"}
              title={masked ? "Show amounts" : "Hide amounts"}
              whileTap={{ scale: 0.96 }}
              onClick={() => setMasked(!masked)}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={masked ? "locked" : "open"}
                  initial={{ opacity: 0, scale: 0.25, filter: "blur(4px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, scale: 0.25, filter: "blur(4px)" }}
                  transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                  style={{ display: "inline-grid", placeItems: "center" }}
                >
                  {masked ? <Lock size={18} strokeWidth={1.85} /> : <LockOpen size={18} strokeWidth={1.85} />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          )}
          {showMenu && (
            <Link
              href="/screens#menu"
              className="ow-icon-btn menu-entry"
              aria-label="Open menu"
              onClick={(e) => navigateScreens(e, "menu")}
            >
              <Menu size={20} strokeWidth={1.9} />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function AppFooter({ showSync = true }: { showSync?: boolean }) {
  return (
    <footer className="ow-footer">
      <div style={{ display: "grid", gap: 2 }}>
        <strong style={{ font: "650 14px var(--heading)" }}>OpenWalley</strong>
        <span className="ow-muted" style={{ fontSize: 12 }}>
          Local-first personal finance · v{APP_VERSION}
        </span>
      </div>
      <div className="ow-footer-links">
        <Link href="/">Overview</Link>
        <Link href="/cookies">Cookies and privacy</Link>
        <Link href="/system">Design system</Link>
        <Link href="/screens#194" onClick={(e) => navigateScreens(e, "194")}>
          About
        </Link>
        {showSync && <Link href="/sync">Account &amp; sync</Link>}
      </div>
    </footer>
  );
}
