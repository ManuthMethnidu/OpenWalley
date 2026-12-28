"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { registerOverlay } from "@/lib/overlay-stack";
import { clearReceipts } from "@/lib/receipts";
import { clearLocalLedgerKeys } from "@/lib/storage";

export function DeleteLedgerDialog({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    return registerOverlay(() => {
      if (!busy) onClose();
    });
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;
  const ready = confirmText.trim().toUpperCase() === "DELETE";

  return (
    <div
      className="ow-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Delete local ledger"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <motion.form
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
        className="ow-dialog-panel"
        style={{ display: "grid", gap: 14 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ready || busy) return;
          setBusy(true);
          setStatus("Deleting local ledger…");
          try {
            clearLocalLedgerKeys();
            await clearReceipts().catch(() => {});
            location.replace("/");
          } catch {
            setStatus("Could not clear browser storage. Clear site data in your browser settings.");
            setBusy(false);
          }
        }}
      >
        <h2 style={{ margin: 0, font: "650 22px/1.15 var(--heading)" }}>Delete local ledger</h2>
        <p className="ow-muted ow-pretty" style={{ margin: 0, fontSize: 14, lineHeight: 1.55 }}>
          This permanently removes all local records, accounts, budgets, plans, loans, loyalty cards, receipt photos, and device settings from this browser. Hosted cloud data is not deleted; manage it in Account &amp; sync.
        </p>
        <label className="ow-field">
          <span>Type DELETE to confirm</span>
          <input
            className="ow-input"
            autoComplete="off"
            placeholder="DELETE"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoFocus
          />
        </label>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" className="ow-btn ow-btn-secondary" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="ow-btn ow-btn-secondary"
            disabled={!ready || busy}
            style={{ color: "var(--danger)", borderColor: ready ? "var(--danger)" : "var(--rule)" }}
          >
            Delete local ledger
          </button>
        </div>
        {status && (
          <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 14 }}>
            {status}
          </p>
        )}
      </motion.form>
    </div>
  );
}
