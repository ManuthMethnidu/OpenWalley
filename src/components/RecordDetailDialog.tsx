"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { registerOverlay } from "@/lib/overlay-stack";
import { receiptStore } from "@/lib/receipts";
import { renderSummaryCardCanvas } from "@/lib/share-card";
import { formatMoney, formatSignedMoney, localIsoDate, readLedger, recordStamp, saveLedger, saveScreenState } from "@/lib/storage";
import type { CollectionItem, LedgerRecord } from "@/lib/types";
import { useAppState } from "./AppProviders";

export function RecordDetailDialog({
  record,
  onClose,
  onEdit,
  onDeleted,
  onStatus,
}: {
  record: LedgerRecord | null;
  onClose: () => void;
  onEdit: (r: LedgerRecord) => void;
  onDeleted?: () => void;
  onStatus?: (msg: string) => void;
}) {
  const { preferences, screenState, masked, refresh } = useAppState();
  const [mode, setMode] = useState<"detail" | "share" | "split">("detail");
  const [shareStatus, setShareStatus] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [shareText, setShareText] = useState("");
  const [copied, setCopied] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState("");
  const [splitKind, setSplitKind] = useState<"even" | "pct">("even");
  const [friendsRaw, setFriendsRaw] = useState("Friend 1");
  const [customPcts, setCustomPcts] = useState<Record<string, string>>({});
  const [splitIncludeSelf, setSplitIncludeSelf] = useState(true);
  const [splitErr, setSplitErr] = useState("");
  const [customShareCard, setCustomShareCard] = useState<{ heading: string; subheading: string; badge: string; rows: [string, string][] } | null>(null);
  const canvasHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!record) return;
    return registerOverlay(() => {
      if (mode === "share" || mode === "split") setMode("detail");
      else onClose();
    });
  }, [record, mode, onClose]);

  useEffect(() => {
    setMode("detail");
    setShareStatus("");
    setCopied(false);
    setSplitErr("");
    setCustomShareCard(null);
    let active = true;
    let url = "";
    setReceiptUrl("");
    const key = record?.metadata?.ReceiptKey;
    if (key) {
      receiptStore<Blob>("readonly", (s) => s.get(key))
        .then((blob) => {
          if (!active || !blob) return;
          url = URL.createObjectURL(blob);
          setReceiptUrl(url);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [record]);

  useEffect(() => {
    if (mode !== "share" || !record || !canvasHost.current) return;
    let alive = true;
    (async () => {
      try {
        await document.fonts?.ready;
      } catch {}
      if (!alive || !canvasHost.current) return;
      const spec = customShareCard || (() => {
        const sign = record.destination ? "" : record.cents < 0 ? "−" : "+";
        const amountText = `${sign}${formatMoney(record.cents)} ${preferences.currency}`;
        const badge = record.destination ? "Transfer" : record.category === "Opening" ? "Opening" : record.cents < 0 ? "Expense" : "Income";
        const rows: [string, string][] = [
          record.destination ? ["Transfer", `${record.account} → ${record.destination}`] : ["Account", record.account],
          ["Category", record.label || record.category],
          ["Date", recordStamp(record).replace("T", " ")],
        ];
        if (record.metadata?.Payee) rows.push(["Payee", record.metadata.Payee]);
        if (record.metadata?.Labels) rows.push(["Labels", record.metadata.Labels]);
        return { heading: amountText, subheading: record.title, badge, rows };
      })();
      const text = [spec.subheading, `Total: ${spec.heading}`, ...spec.rows.map(([k, v]) => `${k}: ${v}`)].join("\n");
      setShareText(text);

      const canvas = renderSummaryCardCanvas({
        heading: spec.heading,
        subheading: spec.subheading,
        badge: spec.badge,
        rows: spec.rows,
        ariaLabel: text,
      });
      canvas.style.cssText = "display:block;width:100%;height:auto";
      canvas.className = "ow-img-outline";
      canvasHost.current.replaceChildren(canvas);

      try {
        const url = canvas.toDataURL("image/png");
        setShareUrl(url);
        const bytes = Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
        setShareFile(new File([bytes], customShareCard ? "openwalley-split-iou.png" : "openwalley-record.png", { type: "image/png" }));
      } catch {
        setShareStatus("Could not prepare the image. Copy the text summary instead.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [mode, record, preferences.currency, customShareCard]);

  const handleDelete = () => {
    if (!record) return;
    if (!confirm(`Delete "${record.title}"? Balances will update immediately.`)) return;
    saveLedger(readLedger().filter((r) => r.id !== record.id));
    onDeleted?.();
    onStatus?.("Record deleted.");
    onClose();
  };

  const friendNames = friendsRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  const computedSplits = (() => {
    if (!record || !friendNames.length) return [];
    const totalAbs = Math.abs(record.cents);
    if (splitKind === "even") {
      const divisor = friendNames.length + (splitIncludeSelf ? 1 : 0);
      const each = Math.round(totalAbs / divisor);
      return friendNames.map((name) => ({ name, cents: each, pct: Math.round((100 / divisor) * 10) / 10 }));
    }
    return friendNames.map((name) => {
      const pct = Math.max(0, Math.min(100, Number(customPcts[name] ?? (100 / (friendNames.length + (splitIncludeSelf ? 1 : 0))).toFixed(1))));
      return { name, cents: Math.round((totalAbs * pct) / 100), pct };
    });
  })();

  const commitSplitAndShare = () => {
    if (!record) return;
    if (!friendNames.length) {
      setSplitErr("Enter at least one friend's name.");
      return;
    }
    const pctSum = computedSplits.reduce((s, x) => s + x.pct, 0);
    if (splitKind === "pct" && pctSum > 100.01) {
      setSplitErr("Total percentages cannot exceed 100%.");
      return;
    }
    const existing = screenState.collections?.debts || [];
    const newItems: CollectionItem[] = computedSplits
      .filter((s) => s.cents > 0)
      .map((s) => ({
        title: `${s.name} · ${record.title}`.slice(0, 64),
        fields: {
          Name: `${s.name} · ${record.title}`.slice(0, 64),
          Kind: "I lent",
          Amount: (s.cents / 100).toFixed(2),
          Currency: preferences.currency,
          "Due date": localIsoDate(),
          Closed: false,
        },
      }));
    const merged = [
      ...existing.filter((d) => !newItems.some((n) => n.title === d.title)),
      ...newItems,
    ];
    saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), debts: merged } });
    refresh();
    setCustomShareCard({
      heading: `${formatMoney(Math.abs(record.cents))} ${preferences.currency}`,
      subheading: `Split · ${record.title}`,
      badge: "Bill split",
      rows: [
        ...computedSplits.map<[string, string]>((s) => [
          `${s.name} (${s.pct}%)`,
          `${formatMoney(s.cents)} ${preferences.currency}`,
        ]),
        ["Date", recordStamp(record).slice(0, 10)],
      ],
    });
    setSplitErr("");
    setMode("share");
    onStatus?.(`Added ${newItems.length} IOU ${newItems.length === 1 ? "entry" : "entries"} to Debts.`);
  };

  const canShareImage = Boolean(
    shareFile && typeof navigator !== "undefined" && navigator.share && navigator.canShare?.({ files: [shareFile] }),
  );

  return (
    <AnimatePresence>
      {record && (
        <motion.div
          className="ow-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={mode === "share" ? "Share record" : mode === "split" ? "Split bill" : "Record detail"}
            className="ow-dialog-panel"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            {mode === "detail" && (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <button type="button" className="ow-btn ow-btn-secondary" onClick={onClose}>
                    ‹ Back
                  </button>
                  <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Record detail</h2>
                </div>
                <div style={{ font: "650 38px/1.1 var(--heading)", fontVariantNumeric: "tabular-nums" }}>
                  {formatSignedMoney(record, preferences.currency, masked)}
                </div>
                <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "12px 16px", paddingBlock: 14, margin: 0, borderBlock: "1px solid var(--rule)" }}>
                  <dt className="ow-muted">Note</dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>{record.title}</dd>
                  <dt className="ow-muted">Account</dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>{record.account}</dd>
                  {record.destination && (
                    <>
                      <dt className="ow-muted">To account</dt>
                      <dd style={{ margin: 0, textAlign: "right" }}>{record.destination}</dd>
                    </>
                  )}
                  <dt className="ow-muted">Category</dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>{record.label || record.category}</dd>
                  <dt className="ow-muted">Date</dt>
                  <dd style={{ margin: 0, textAlign: "right" }}>{recordStamp(record).replace("T", " · ")}</dd>
                  {record.metadata?.Payee && (
                    <>
                      <dt className="ow-muted">Payee</dt>
                      <dd style={{ margin: 0, textAlign: "right" }}>{record.metadata.Payee}</dd>
                    </>
                  )}
                  {record.metadata?.Labels && (
                    <>
                      <dt className="ow-muted">Labels</dt>
                      <dd style={{ margin: 0, textAlign: "right" }}>{record.metadata.Labels}</dd>
                    </>
                  )}
                </dl>
                {receiptUrl && (
                  <figure style={{ margin: 0, display: "grid", gap: 6 }}>
                    <figcaption className="ow-muted" style={{ fontSize: 13 }}>Receipt photo</figcaption>
                    <img src={receiptUrl} alt="Attached receipt" className="ow-img-outline" style={{ width: "100%", maxHeight: 240, objectFit: "contain", background: "var(--surface)" }} />
                  </figure>
                )}
                <div style={{ display: "grid", gap: 8 }}>
                  <button type="button" className="ow-btn ow-btn-primary" onClick={() => onEdit(record)}>
                    Edit record
                  </button>
                  <div style={{ display: "grid", gridTemplateColumns: record.cents < 0 && !record.destination ? "1fr 1fr" : "1fr", gap: 8 }}>
                    <button
                      type="button"
                      className="ow-btn ow-btn-secondary"
                      onClick={() => {
                        if (masked) {
                          onStatus?.("Show amounts before sharing a record.");
                          onClose();
                          return;
                        }
                        setCustomShareCard(null);
                        setMode("share");
                      }}
                    >
                      Share record
                    </button>
                    {record.cents < 0 && !record.destination && (
                      <button
                        type="button"
                        className="ow-btn ow-btn-secondary"
                        onClick={() => {
                          if (masked) {
                            onStatus?.("Show amounts before splitting a bill.");
                            onClose();
                            return;
                          }
                          setMode("split");
                        }}
                      >
                        Split bill
                      </button>
                    )}
                  </div>
                </div>
                <div className="ow-danger-divider">
                  <button type="button" className="ow-btn ow-btn-danger-link" onClick={handleDelete}>
                    Delete record
                  </button>
                </div>
              </div>
            )}

            {mode === "split" && (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <button type="button" className="ow-btn ow-btn-secondary" onClick={() => setMode("detail")}>
                    ‹ Back
                  </button>
                  <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Split bill &amp; IOUs</h2>
                </div>
                <div className="ow-surface-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="ow-muted" style={{ fontSize: 13 }}>{record.title}</span>
                  <strong className="ow-tabular" style={{ fontSize: 18 }}>
                    {formatMoney(Math.abs(record.cents), preferences.currency)}
                  </strong>
                </div>
                <SegmentedControl value={splitKind} onChange={(v) => setSplitKind(v as "even" | "pct")} label="Split method" layout="fill">
                  <SegmentedControlItem value="even" label="Even split" />
                  <SegmentedControlItem value="pct" label="Custom %" />
                </SegmentedControl>
                <label className="ow-field">
                  <span>Friends (comma-separated)</span>
                  <input
                    className="ow-input"
                    value={friendsRaw}
                    onChange={(e) => setFriendsRaw(e.target.value)}
                    placeholder="Amaya, Kasun"
                  />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
                  <input type="checkbox" checked={splitIncludeSelf} onChange={(e) => setSplitIncludeSelf(e.target.checked)} />
                  <span>Include me in the split</span>
                </label>
                {computedSplits.length > 0 && (
                  <div className="ow-page-card" style={{ display: "grid", gap: 8 }}>
                    {computedSplits.map((s) => (
                      <div key={s.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <span style={{ fontSize: 14 }}>{s.name}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {splitKind === "pct" && (
                            <input
                              className="ow-input ow-tabular"
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              value={customPcts[s.name] ?? String(s.pct)}
                              onChange={(e) => setCustomPcts({ ...customPcts, [s.name]: e.target.value })}
                              aria-label={`${s.name} percentage`}
                              style={{ width: 72, minHeight: 36, padding: "4px 8px" }}
                            />
                          )}
                          <strong className="ow-tabular" style={{ fontSize: 14 }}>
                            {formatMoney(s.cents, preferences.currency)}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {splitErr && <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 13 }}>{splitErr}</p>}
                <button type="button" className="ow-btn ow-btn-primary" onClick={commitSplitAndShare}>
                  Create IOUs &amp; share card
                </button>
              </div>
            )}

            {mode === "share" && (
              <div style={{ display: "grid", gap: 14 }}>
                <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>
                  {customShareCard ? "Share split IOU card" : "Share record"}
                </h2>
                <div ref={canvasHost} />
                {shareStatus && (
                  <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
                    {shareStatus}
                  </p>
                )}
                <div style={{ display: "grid", gap: 8 }}>
                  {canShareImage && shareFile && (
                    <button
                      type="button"
                      className="ow-btn ow-btn-primary"
                      onClick={async () => {
                        try {
                          await navigator.share({ title: record.title, files: [shareFile] });
                        } catch (err: any) {
                          if (err?.name !== "AbortError") setShareStatus("Download the image to share it from your device.");
                        }
                      }}
                    >
                      Share image
                    </button>
                  )}
                  {shareUrl && (
                    <button
                      type="button"
                      className={canShareImage ? "ow-btn ow-btn-secondary" : "ow-btn ow-btn-primary"}
                      onClick={() => {
                        const a = document.createElement("a");
                        a.href = shareUrl;
                        a.download = customShareCard ? "openwalley-split-iou.png" : "openwalley-record.png";
                        a.click();
                      }}
                    >
                      Download PNG
                    </button>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      type="button"
                      className="ow-btn ow-btn-secondary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(shareText);
                          setCopied(true);
                        } catch {
                          setShareStatus("Copy failed — use Download PNG.");
                        }
                      }}
                    >
                      {copied ? "Copied" : "Copy text"}
                    </button>
                    <button type="button" className="ow-btn ow-btn-secondary" onClick={onClose}>
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
