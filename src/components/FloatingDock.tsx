"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Copy,
  Home,
  MessageSquareText,
  Mic,
  PenLine,
  Plus,
  ReceiptText,
  ScanText,
  Settings,
} from "lucide-react";
import { registerOverlay } from "@/lib/overlay-stack";
import { GlassSurface } from "./GlassSurface";
import { useAppState } from "./AppProviders";

function gotoScreensHash(e: React.MouseEvent, h: string) {
  if (typeof window !== "undefined" && (location.pathname === "/screens" || location.pathname === "/screens.html")) {
    e.preventDefault();
    location.hash = h;
    window.dispatchEvent(new Event("hashchange"));
  }
}

export function FloatingDock({
  active = "home",
  onHomeClick,
  onRecordsClick,
  onNewRecord,
  onUseTemplate,
  onVoiceAdd,
  onPasteSms,
  onScanReceipt,
}: {
  active?: "home" | "records" | "stats" | "settings" | "none";
  onHomeClick?: () => void;
  onRecordsClick?: () => void;
  onNewRecord: () => void;
  onUseTemplate?: (t: any) => void;
  onVoiceAdd?: () => void;
  onPasteSms?: () => void;
  onScanReceipt?: () => void;
}) {
  const { screenState } = useAppState();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    return registerOverlay(() => setOpen(false));
  }, [open]);

  const templates = screenState.collections?.templates || [];
  const shown = templates.slice(0, 3);

  return (
    <div className="ow-dock-wrap">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: 8, scale: 0.96, filter: "blur(4px)" }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            style={{ transformOrigin: "bottom center" }}
          >
            <GlassSurface className="ow-fab-menu">
              {onScanReceipt && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onScanReceipt();
                  }}
                >
                  <ScanText size={16} strokeWidth={1.75} />
                  <span>Scan receipt (OCR)</span>
                </button>
              )}
              {onVoiceAdd && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onVoiceAdd();
                  }}
                >
                  <Mic size={16} strokeWidth={1.75} />
                  <span>Voice add</span>
                </button>
              )}
              {onPasteSms && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onPasteSms();
                  }}
                >
                  <MessageSquareText size={16} strokeWidth={1.75} />
                  <span>Paste bank SMS</span>
                </button>
              )}
              {shown.map((t) => (
                <button
                  key={t.title}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onUseTemplate?.(t);
                  }}
                >
                  <Copy size={16} strokeWidth={1.75} />
                  <span>Template · {t.title}</span>
                </button>
              ))}
              {templates.length > shown.length ? (
                <Link href="/screens#40" onClick={(e) => { setOpen(false); gotoScreensHash(e, "40"); }}>
                  <Copy size={16} strokeWidth={1.75} />
                  <span>More templates ({templates.length - shown.length})</span>
                </Link>
              ) : !templates.length ? (
                <Link href="/screens#43" onClick={(e) => { setOpen(false); gotoScreensHash(e, "43"); }}>
                  <Copy size={16} strokeWidth={1.75} />
                  <span>Create template</span>
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onNewRecord();
                }}
                style={{ fontWeight: 600 }}
              >
                <PenLine size={16} strokeWidth={1.85} />
                <span>New record</span>
              </button>
            </GlassSurface>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="ow-dock" aria-label="Quick dock">
        {onHomeClick ? (
          <button
            type="button"
            className="ow-dock-item"
            aria-label="Home"
            aria-current={active === "home" ? "page" : undefined}
            onClick={onHomeClick}
          >
            {active === "home" && (
              <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
            )}
            <Home size={20} strokeWidth={active === "home" ? 2.15 : 1.75} />
          </button>
        ) : (
          <Link href="/home" className="ow-dock-item" aria-label="Home" aria-current={active === "home" ? "page" : undefined}>
            {active === "home" && (
              <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
            )}
            <Home size={20} strokeWidth={active === "home" ? 2.15 : 1.75} />
          </Link>
        )}

        {onRecordsClick ? (
          <button
            type="button"
            className="ow-dock-item"
            aria-label="Records"
            aria-current={active === "records" ? "page" : undefined}
            onClick={onRecordsClick}
          >
            {active === "records" && (
              <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
            )}
            <ReceiptText size={20} strokeWidth={active === "records" ? 2.15 : 1.75} />
          </button>
        ) : (
          <Link href="/home?view=records" className="ow-dock-item" aria-label="Records" aria-current={active === "records" ? "page" : undefined}>
            {active === "records" && (
              <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
            )}
            <ReceiptText size={20} strokeWidth={active === "records" ? 2.15 : 1.75} />
          </Link>
        )}

        <button
          type="button"
          className="ow-dock-plus ow-fab-trigger"
          aria-label={open ? "Close quick add" : "Quick add"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <motion.span
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ type: "spring", duration: 0.28, bounce: 0 }}
            style={{ display: "grid", placeItems: "center" }}
          >
            <Plus size={22} strokeWidth={2.2} />
          </motion.span>
        </button>

        <Link
          href="/screens#140"
          className="ow-dock-item"
          aria-label="Statistics"
          aria-current={active === "stats" ? "page" : undefined}
          onClick={(e) => gotoScreensHash(e, "140")}
        >
          {active === "stats" && (
            <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
          )}
          <BarChart3 size={20} strokeWidth={active === "stats" ? 2.15 : 1.75} />
        </Link>

        <Link
          href="/screens#1"
          className="ow-dock-item"
          aria-label="Settings"
          aria-current={active === "settings" ? "page" : undefined}
          onClick={(e) => gotoScreensHash(e, "1")}
        >
          {active === "settings" && (
            <motion.span layoutId="ow-dock-active" className="ow-dock-active-bg" transition={{ type: "spring", duration: 0.36, bounce: 0 }} />
          )}
          <Settings size={20} strokeWidth={active === "settings" ? 2.15 : 1.75} />
        </Link>
      </nav>
    </div>
  );
}
