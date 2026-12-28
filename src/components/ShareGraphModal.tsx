"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { registerOverlay } from "@/lib/overlay-stack";
import { renderSummaryCardCanvas, type SummaryCardSpec } from "@/lib/share-card";

export function ShareGraphModal({
  spec,
  filename = "openwalley-graph.png",
  isOpen,
  onClose,
  switcher,
}: {
  spec: SummaryCardSpec | null;
  filename?: string;
  isOpen: boolean;
  onClose: () => void;
  switcher?: React.ReactNode;
}) {
  const [pngUrl, setPngUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    return registerOverlay(onClose);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !spec) return;
    let alive = true;
    setCopied(false);
    setStatus("");
    (async () => {
      try {
        await document.fonts?.ready;
      } catch {}
      if (!alive) return;
      try {
        const canvas = renderSummaryCardCanvas(spec);
        const url = canvas.toDataURL("image/png");
        setPngUrl(url);
        const bytes = Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
        setFile(new File([bytes], filename, { type: "image/png" }));
      } catch {
        setStatus("Could not generate the image. Try Copy text instead.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [isOpen, spec, filename]);

  const shareText = spec
    ? [spec.heading, spec.subheading, ...spec.rows.map(([k, v]) => (v ? `${k}: ${v}` : k))].filter(Boolean).join("\n")
    : "";

  const canShareImage = Boolean(
    file && typeof navigator !== "undefined" && navigator.share && navigator.canShare?.({ files: [file] }),
  );

  return (
    <AnimatePresence>
      {isOpen && spec && (
        <motion.div
          className="ow-dialog-backdrop ow-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Share graph image"
            className="ow-dialog-panel ow-sheet-frosted"
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ type: "spring", duration: 0.32, bounce: 0 }}
            onClick={(e) => e.stopPropagation()}
            style={{ display: "grid", gap: 12 }}
          >
            <span className="ow-sheet-handle" aria-hidden="true" />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Share graph</h2>
              <button type="button" className="ow-btn ow-btn-secondary" style={{ minHeight: 36, paddingInline: 12 }} onClick={onClose}>
                Done
              </button>
            </div>

            {switcher}

            {pngUrl && (
              <img
                src={pngUrl}
                alt={spec.ariaLabel || `${spec.badge || "OpenWalley"} graph card`}
                className="ow-img-outline"
                style={{ width: "100%", height: "auto", display: "block", borderRadius: 12 }}
              />
            )}

            {status && (
              <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
                {status}
              </p>
            )}

            <div style={{ display: "grid", gap: 8 }}>
              {canShareImage && file && (
                <button
                  type="button"
                  className="ow-btn ow-btn-primary"
                  onClick={async () => {
                    try {
                      await navigator.share({ title: `OpenWalley · ${spec.badge || "Graph"}`, files: [file] });
                    } catch (err: any) {
                      if (err?.name !== "AbortError") setStatus("Use Download PNG to share from your device.");
                    }
                  }}
                >
                  Share image
                </button>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {pngUrl && (
                  <a
                    href={pngUrl}
                    download={filename}
                    className={canShareImage ? "ow-btn ow-btn-secondary" : "ow-btn ow-btn-primary"}
                  >
                    Download PNG
                  </a>
                )}
                <button
                  type="button"
                  className="ow-btn ow-btn-secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(shareText);
                      setCopied(true);
                    } catch {
                      setStatus("Copy failed — use Download PNG.");
                    }
                  }}
                >
                  {copied ? "Copied" : "Copy text"}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
