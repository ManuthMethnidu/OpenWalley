"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Copy, MessageSquareText, Mic, PenLine, Plus } from "lucide-react";
import { GlassSurface } from "./GlassSurface";
import { useAppState } from "./AppProviders";

export function QuickAddFab({
  onNewRecord,
  onUseTemplate,
  onVoiceAdd,
  onPasteSms,
}: {
  onNewRecord: () => void;
  onUseTemplate: (t: any) => void;
  onVoiceAdd?: () => void;
  onPasteSms?: () => void;
}) {
  const { screenState } = useAppState();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const templates = screenState.collections?.templates || [];
  const shown = templates.slice(0, 3);

  return (
    <div className="ow-fab">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            style={{ transformOrigin: "bottom right" }}
          >
            <GlassSurface className="ow-fab-menu">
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
                    onUseTemplate(t);
                  }}
                >
                  <Copy size={16} strokeWidth={1.75} />
                  <span>Template · {t.title}</span>
                </button>
              ))}
              {templates.length > shown.length ? (
                <Link href="/screens#40" onClick={() => setOpen(false)}>
                  <Copy size={16} strokeWidth={1.75} />
                  <span>More templates ({templates.length - shown.length})</span>
                </Link>
              ) : !templates.length ? (
                <Link href="/screens#43" onClick={() => setOpen(false)}>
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
      <button
        type="button"
        className="ow-fab-trigger"
        aria-label={open ? "Close quick add" : "Quick add"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.16 }} style={{ display: "grid", placeItems: "center" }}>
          <Plus size={24} strokeWidth={2.1} />
        </motion.span>
      </button>
    </div>
  );
}
