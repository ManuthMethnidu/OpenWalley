"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, MicOff, ScanText, Sparkles } from "lucide-react";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { CATEGORY_GROUPS, INCOME_CATEGORIES } from "@/lib/categories";
import { registerOverlay } from "@/lib/overlay-stack";
import { receiptStore } from "@/lib/receipts";
import { parseBankSms, parseReceiptOcrText, parseVoiceEntry } from "@/lib/smart-ledger";
import { isNativeCapacitor, localIsoDateTime, newRecordId, playSaveSound, readLedger, recordStamp, saveLedger } from "@/lib/storage";
import type { LedgerRecord, RecordCategory } from "@/lib/types";
import { useAppState } from "./AppProviders";

function evalAmount(expr: string): number | null {
  const clean = expr.replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, "").trim();
  if (!clean) return null;
  if (!/^[0-9+\-*/.\s]+$/.test(clean)) return null;
  try {
    const val = Function(`"use strict"; return (${clean});`)();
    if (typeof val !== "number" || !Number.isFinite(val)) return null;
    return val;
  } catch {
    return null;
  }
}

export function RecordEntryDialog({
  isOpen,
  onClose,
  editing,
  initialMode = "Expense",
  initialDraft,
  initialOpenSms = false,
  autoStartVoice = false,
  autoStartReceipt = false,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  editing?: LedgerRecord | null;
  initialMode?: "Expense" | "Income" | "Transfer";
  initialDraft?: {
    amount?: string;
    account?: string;
    category?: string;
    note?: string;
    payee?: string;
    labels?: string;
    dateTime?: string;
    rawSms?: string;
    type?: "Expense" | "Income" | "Transfer";
    onCommitDismiss?: () => void;
  } | null;
  initialOpenSms?: boolean;
  autoStartVoice?: boolean;
  autoStartReceipt?: boolean;
  onSaved?: (msg: string) => void;
}) {
  const { preferences, cacheCount } = useAppState();
  const [kind, setKind] = useState<"Expense" | "Income" | "Transfer">("Expense");
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState("Cash");
  const [destination, setDestination] = useState("Bank");
  const [categoryLabel, setCategoryLabel] = useState("Groceries");
  const [note, setNote] = useState("");
  const [payee, setPayee] = useState("");
  const [labels, setLabels] = useState("");
  const [dateTime, setDateTime] = useState(localIsoDateTime());
  const [receiptKey, setReceiptKey] = useState("");
  const [receiptPreview, setReceiptPreview] = useState("");
  const [receiptNote, setReceiptNote] = useState("");
  const [smartOpen, setSmartOpen] = useState(false);
  const [smsText, setSmsText] = useState("");
  const [smartStatus, setSmartStatus] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrPct, setOcrPct] = useState(0);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recRef = useRef<any>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    return registerOverlay(onClose);
  }, [isOpen, onClose]);

  const stopVoice = useCallback(() => {
    try {
      recRef.current?.stop?.();
    } catch {}
    recRef.current = null;
    setListening(false);
  }, []);

  const applyParsed = useCallback(
    (parsed: ReturnType<typeof parseBankSms>, sourceLabel: string) => {
      if (parsed.kind === "Income" || parsed.kind === "Expense" || (parsed.kind === "Transfer" && preferences.accounts.length >= 2)) {
        setKind(parsed.kind);
      }
      if (parsed.amount) setAmount(parsed.amount);
      if (parsed.category) setCategoryLabel(parsed.category);
      if (parsed.merchant) {
        setNote(parsed.merchant);
        setPayee(parsed.merchant);
      }
      if (parsed.dateTime) setDateTime(parsed.dateTime);
      if (parsed.accountHint) {
        const match = preferences.accounts.find((a) => a.toLowerCase() === parsed.accountHint!.toLowerCase());
        if (match) setAccount(match);
      }
      const bits = [
        parsed.amount ? `${parsed.amount}` : "",
        parsed.category || "",
        parsed.merchant || "",
      ].filter(Boolean);
      setSmartStatus(bits.length ? `${sourceLabel}: ${bits.join(" · ")}` : `${sourceLabel}: review fields below.`);
    },
    [preferences.accounts],
  );

  const startVoice = useCallback(async () => {
    const nativeSpeech = isNativeCapacitor() ? (window as any).Capacitor?.Plugins?.NativeSpeech : null;
    if (nativeSpeech?.listen) {
      stopVoice();
      setSmartOpen(true);
      setListening(true);
      setSmartStatus("Opening Android voice input…");
      try {
        const res = await nativeSpeech.listen({
          prompt: "Say e.g. coffee 650 cash",
          language: navigator.language || "en-US",
        });
        const transcript = String(res?.text || "").trim();
        if (transcript) {
          const parsed = parseVoiceEntry(transcript, preferences.accounts);
          applyParsed(parsed, `Heard "${transcript}"`);
        } else if (res?.cancelled) {
          setSmartStatus("Voice input cancelled.");
        } else {
          setSmartStatus("No speech heard. Try again or type the amount.");
        }
      } catch (err: any) {
        setSmartStatus(err?.message || "Speech recognition is unavailable on this device.");
      } finally {
        setListening(false);
      }
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSmartOpen(true);
      setSmartStatus("Voice recognition isn't supported in this browser — type or paste an SMS instead.");
      return;
    }
    stopVoice();
    try {
      const rec = new SpeechRec();
      rec.lang = navigator.language || "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recRef.current = rec;
      setListening(true);
      setSmartStatus("Listening… say e.g. \"coffee 650 cash\"");
      rec.onresult = (ev: any) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          const parsed = parseVoiceEntry(transcript, preferences.accounts);
          applyParsed(parsed, `Heard "${transcript}"`);
        }
      };
      rec.onerror = () => {
        setSmartStatus("Could not capture voice input. Try again or type the amount.");
      };
      rec.onend = () => {
        recRef.current = null;
        setListening(false);
      };
      rec.start();
    } catch {
      setListening(false);
      setSmartStatus("Microphone unavailable.");
    }
  }, [applyParsed, preferences.accounts, stopVoice]);

  const handleReceiptFile = async (file: File, runOcr: boolean) => {
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      setReceiptNote("Choose an image smaller than 5 MB.");
      return;
    }
    const key = receiptKey || `receipt-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      await receiptStore("readwrite", (s) => s.put(file, key));
      setReceiptKey(key);
      setReceiptPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setReceiptNote(`${file.name} · ${Math.ceil(file.size / 1024)} KB (stored on device)`);
    } catch {
      setReceiptNote("Device storage unavailable.");
    }

    if (runOcr) {
      setOcrBusy(true);
      setOcrPct(0);
      setSmartOpen(true);
      setSmartStatus("Loading OCR engine (first scan downloads ~10 MB model, cached offline after)…");
      let worker: any = null;
      try {
        const { createWorker } = await import("tesseract.js");
        worker = await createWorker("eng", 1, {
          logger: (m: any) => {
            if (typeof m?.progress === "number") setOcrPct(Math.round(m.progress * 100));
          },
        });
        const { data } = await worker.recognize(file);
        const text = String(data?.text || "").trim();
        if (!text) {
          setSmartStatus("No readable text found in this receipt photo.");
        } else {
          const parsed = parseReceiptOcrText(text);
          applyParsed(parsed, "Receipt OCR");
        }
      } catch {
        setSmartStatus("Receipt OCR could not load (requires one-time download of the language model). Image is still attached.");
      } finally {
        await worker?.terminate?.().catch(() => {});
        setOcrBusy(false);
      }
    }
  };

  useEffect(() => {
    return () => {
      stopVoice();
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview, stopVoice]);

  useEffect(() => {
    if (!isOpen) {
      stopVoice();
      return;
    }
    setError("");
    setReceiptNote("");
    setSmsText(initialDraft?.rawSms || "");
    setSmartStatus(initialDraft?.rawSms ? "Parsed shared alert — review fields below." : "");
    setSmartOpen(Boolean(initialOpenSms || initialDraft?.rawSms));
    setReceiptPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
    if (editing) {
      const m = editing.category === "Transfer" ? "Transfer" : editing.cents > 0 ? "Income" : "Expense";
      setKind(m);
      setAmount(String(Math.abs(editing.cents) / 100));
      setAccount(editing.account);
      setDestination(editing.destination || preferences.accounts.find((a) => a !== editing.account) || preferences.accounts[0] || "Bank");
      setCategoryLabel(editing.label || editing.title || (m === "Income" ? "Salary" : "Groceries"));
      setNote(editing.title || "");
      setPayee(editing.metadata?.Payee || "");
      setLabels(editing.metadata?.Labels || "");
      setDateTime(recordStamp(editing));
      const existingKey = editing.metadata?.ReceiptKey || "";
      setReceiptKey(existingKey);
      if (existingKey) {
        receiptStore<Blob>("readonly", (s) => s.get(existingKey))
          .then((blob) => {
            if (blob) setReceiptPreview(URL.createObjectURL(blob));
          })
          .catch(() => {});
      }
    } else {
      const m = initialDraft?.type || initialMode;
      setKind(m);
      setAmount(initialDraft?.amount || "");
      const defAcc = initialDraft?.account && preferences.accounts.includes(initialDraft.account) ? initialDraft.account : preferences.accounts[0] || "Cash";
      setAccount(defAcc);
      setDestination(preferences.accounts.find((a) => a !== defAcc) || defAcc);
      setCategoryLabel(initialDraft?.category || (m === "Income" ? "Salary" : "Groceries"));
      setNote(initialDraft?.note || "");
      setPayee(initialDraft?.payee || "");
      setLabels(initialDraft?.labels || "");
      setDateTime(initialDraft?.dateTime || localIsoDateTime());
      setReceiptKey("");
      if (autoStartVoice) {
        window.setTimeout(() => startVoice(), 180);
      }
      if (autoStartReceipt) {
        setSmartOpen(true);
        setSmartStatus("Tap Take photo to open the camera, or Pick image for a saved receipt.");
      }
    }
  }, [isOpen, editing, initialMode, initialDraft, initialOpenSms, autoStartVoice, autoStartReceipt, preferences.accounts, startVoice, stopVoice]);

  const accountChoices = [...preferences.accounts];
  if (editing && !accountChoices.includes(editing.account)) accountChoices.push(editing.account);
  if (editing?.destination && !accountChoices.includes(editing.destination)) accountChoices.push(editing.destination);

  const tapKey = (k: string) => {
    setError("");
    if (k === "⌫") setAmount((v) => v.slice(0, -1));
    else if (k === "=") {
      const val = evalAmount(amount);
      if (val !== null) setAmount(String(Math.round(val * 100) / 100));
    } else setAmount((v) => v + k);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = evalAmount(amount);
    if (numeric === null || numeric <= 0 || numeric >= 1e9) {
      setError("Enter a positive amount.");
      return;
    }
    const centsAbs = Math.round(numeric * 100);
    if (!centsAbs) {
      setError("Enter an amount above zero.");
      return;
    }
    if (kind === "Transfer" && (accountChoices.length < 2 || account === destination)) {
      setError("Choose two different accounts for a transfer.");
      return;
    }

    const groupMatch = CATEGORY_GROUPS.find((g) => (g.items as readonly string[]).includes(categoryLabel));
    const category: RecordCategory =
      editing?.category === "Opening"
        ? "Opening"
        : kind === "Transfer"
          ? "Transfer"
          : kind === "Income"
            ? "Income"
            : ((groupMatch?.group || "Other") as RecordCategory);

    const signedCents = editing?.category === "Opening" ? (editing.cents < 0 ? -centsAbs : centsAbs) : kind === "Income" ? centsAbs : -centsAbs;
    const title = note.trim() || (kind === "Transfer" ? `Transfer to ${destination}` : editing?.category === "Opening" ? "Opening" : categoryLabel);
    const metadata: Record<string, string> = { ...(editing?.metadata || {}) };
    if (payee.trim()) metadata.Payee = payee.trim();
    else delete metadata.Payee;
    if (labels.trim()) metadata.Labels = labels.trim();
    else delete metadata.Labels;
    if (receiptKey) metadata.ReceiptKey = receiptKey;
    else delete metadata.ReceiptKey;

    const record: LedgerRecord = {
      id: editing?.id || newRecordId(),
      title,
      category,
      account,
      ...(kind === "Transfer" ? { destination } : {}),
      cents: signedCents,
      dateTime,
      day: Number(dateTime.slice(8, 10)) || 1,
      label: kind === "Transfer" ? "Transfer" : editing?.category === "Opening" ? "Opening" : categoryLabel,
      metadata,
    };

    const current = readLedger();
    const next = editing ? current.map((r) => (r.id === editing.id ? record : r)) : [record, ...current];
    saveLedger(next);
    initialDraft?.onCommitDismiss?.();
    playSaveSound();
    onSaved?.(editing ? "Record updated." : "Record added.");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="ow-dialog-backdrop ow-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <div style={{ display: "grid", justifyItems: "center", gap: 10, width: "100%", maxWidth: 440 }}>
            {cacheCount ? (
              <div className="ow-offline-badge" role="status">
                Offline · {cacheCount} files cached
              </div>
            ) : null}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={editing ? "Edit record" : "New record"}
              className="ow-dialog-panel ow-sheet-frosted"
              initial={{ opacity: 0, y: 28, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.985 }}
              transition={{ type: "spring", duration: 0.36, bounce: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="ow-sheet-handle" aria-hidden="true" />
              <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <h2 style={{ margin: 0, font: "650 22px var(--heading)" }}>{editing ? "Edit record" : "New record"}</h2>
                <button type="button" className="ow-btn ow-btn-secondary" onClick={onClose}>
                  Cancel
                </button>
              </div>

              {editing?.category !== "Opening" && (
                <SegmentedControl value={kind} onChange={(v) => setKind(v as any)} label="Record type" layout="fill">
                  <SegmentedControlItem value="Income" label="Income" />
                  <SegmentedControlItem value="Expense" label="Expense" />
                  {accountChoices.length >= 2 && <SegmentedControlItem value="Transfer" label="Transfer" />}
                </SegmentedControl>
              )}

              <div className="ow-field">
                <span>Amount in {preferences.currency}</span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8 }}>
                  <input
                    className="ow-input ow-tabular"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                    style={{ font: "650 28px var(--heading)", textAlign: "right", minHeight: 54 }}
                  />
                  <button
                    type="button"
                    className={listening ? "ow-btn ow-btn-primary" : "ow-btn ow-btn-secondary"}
                    aria-label={listening ? "Stop voice input" : "Voice quick add"}
                    title={listening ? "Stop listening" : "Voice quick add"}
                    style={{ minHeight: 54, paddingInline: 14 }}
                    onClick={() => (listening ? stopVoice() : startVoice())}
                  >
                    {listening ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                </div>
              </div>

              {kind !== "Transfer" && editing?.category !== "Opening" && (
                <div className="ow-scroll-row" role="group" aria-label="Quick category">
                  {!editing && (
                    <button
                      type="button"
                      className="ow-chip"
                      style={{ gap: 5, fontWeight: 600 }}
                      disabled={ocrBusy}
                      onClick={() => {
                        setSmartOpen(true);
                        cameraInputRef.current?.click();
                      }}
                    >
                      <ScanText size={14} strokeWidth={2} />
                      {ocrBusy ? `OCR ${ocrPct}%` : "Scan receipt"}
                    </button>
                  )}
                  {(kind === "Income"
                    ? ["Salary", "Refund", "Bonus"]
                    : ["Groceries", "Bar, cafe", "Public transport", "Utilities"]
                  ).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className="ow-chip"
                      aria-pressed={categoryLabel === chip}
                      onClick={() => setCategoryLabel(chip)}
                    >
                      {chip === "Bar, cafe" ? "Cafe" : chip === "Public transport" ? "Travel" : chip}
                    </button>
                  ))}
                </div>
              )}

              {!editing && (
                <details
                  className="ow-details"
                  open={smartOpen}
                  onToggle={(e) => setSmartOpen((e.currentTarget as HTMLDetailsElement).open)}
                >
                  <summary>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Sparkles size={15} strokeWidth={1.85} />
                      Smart capture (SMS / Receipt OCR)
                    </span>
                  </summary>
                  <div style={{ display: "grid", gap: 10, paddingBlock: 12 }}>
                    <label className="ow-field">
                      <span>Paste bank SMS or alert</span>
                      <textarea
                        className="ow-textarea"
                        rows={2}
                        placeholder="e.g. Paid LKR 1,450.00 at Keells Super on 28/12/2026 via Visa"
                        value={smsText}
                        onChange={(e) => setSmsText(e.target.value)}
                      />
                    </label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="ow-btn ow-btn-secondary"
                        disabled={!smsText.trim()}
                        onClick={() => applyParsed(parseBankSms(smsText), "Parsed SMS")}
                      >
                        Parse SMS
                      </button>
                      <label className="ow-btn ow-btn-secondary" style={{ cursor: ocrBusy ? "wait" : "pointer" }}>
                        <ScanText size={16} />
                        {ocrBusy ? `Scanning ${ocrPct}%…` : "Take photo"}
                        <input
                          ref={cameraInputRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          hidden
                          disabled={ocrBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) void handleReceiptFile(f, true);
                          }}
                        />
                      </label>
                      <label className="ow-btn ow-btn-secondary" style={{ cursor: ocrBusy ? "wait" : "pointer" }}>
                        <ScanText size={16} />
                        {ocrBusy ? `Scanning ${ocrPct}%…` : "Pick image"}
                        <input
                          ref={receiptInputRef}
                          type="file"
                          accept="image/*"
                          hidden
                          disabled={ocrBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) void handleReceiptFile(f, true);
                          }}
                        />
                      </label>
                    </div>
                    {smartStatus && (
                      <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 12 }}>
                        {smartStatus}
                      </p>
                    )}
                  </div>
                </details>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <label className="ow-field">
                  <span>{kind === "Transfer" ? "From account" : "Account"}</span>
                  <select className="ow-select" value={account} onChange={(e) => setAccount(e.target.value)}>
                    {accountChoices.map((a) => (
                      <option key={a} value={a}>
                        {preferences.accounts.includes(a) ? a : `${a} (deleted)`}
                      </option>
                    ))}
                  </select>
                </label>

                {kind === "Transfer" ? (
                  <label className="ow-field">
                    <span>To account</span>
                    <select className="ow-select" value={destination} onChange={(e) => setDestination(e.target.value)}>
                      {accountChoices.map((a) => (
                        <option key={a} value={a}>
                          {preferences.accounts.includes(a) ? a : `${a} (deleted)`}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="ow-field">
                    <span>Category</span>
                    <select className="ow-select" value={categoryLabel} onChange={(e) => setCategoryLabel(e.target.value)}>
                      {kind === "Income"
                        ? INCOME_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))
                        : CATEGORY_GROUPS.flatMap((g) => g.items).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="ow-keypad" aria-label="Calculator keypad">
                {["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", ".", "0", "⌫", "+", "="].map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={k === "=" ? "op span-all" : ["÷", "×", "−", "+"].includes(k) ? "op" : ""}
                    onClick={() => tapKey(k)}
                  >
                    {k}
                  </button>
                ))}
              </div>

              <details className="ow-details">
                <summary>More details</summary>
                <div style={{ display: "grid", gap: 12, paddingBlock: 12 }}>
                  <label className="ow-field">
                    <span>Note</span>
                    <input className="ow-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="What was it for?" />
                  </label>
                  <label className="ow-field">
                    <span>Payee</span>
                    <input className="ow-input" value={payee} onChange={(e) => setPayee(e.target.value)} maxLength={60} placeholder="Optional merchant or person" />
                  </label>
                  <label className="ow-field">
                    <span>Labels</span>
                    <input className="ow-input" value={labels} onChange={(e) => setLabels(e.target.value)} maxLength={80} placeholder="Comma-separated tags" />
                  </label>
                  <label className="ow-field">
                    <span>Date &amp; time</span>
                    <input className="ow-input" type="datetime-local" value={dateTime} onChange={(e) => setDateTime(e.target.value)} />
                  </label>
                  <label className="ow-field">
                    <span>Receipt photo (stays on this device)</span>
                    <input
                      className="ow-input"
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) await handleReceiptFile(file, false);
                      }}
                    />
                  </label>
                  {receiptNote && <p className="ow-muted" style={{ margin: 0, fontSize: 12 }}>{receiptNote}</p>}
                  {receiptPreview && (
                    <div style={{ display: "grid", gap: 8 }}>
                      <img src={receiptPreview} alt="Receipt preview" className="ow-img-outline" style={{ width: "100%", maxHeight: 200, objectFit: "contain", background: "var(--surface)" }} />
                      <button
                        type="button"
                        className="ow-btn ow-btn-danger-link"
                        style={{ justifySelf: "start", paddingInline: 0 }}
                        onClick={async () => {
                          if (receiptKey) await receiptStore("readwrite", (s) => s.delete(receiptKey)).catch(() => {});
                          setReceiptKey("");
                          setReceiptPreview((prev) => {
                            if (prev) URL.revokeObjectURL(prev);
                            return "";
                          });
                          setReceiptNote("Receipt removed.");
                        }}
                      >
                        Remove receipt
                      </button>
                    </div>
                  )}
                </div>
              </details>

              {error && (
                <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: 14 }}>
                  {error}
                </p>
              )}

              <button type="submit" className="ow-btn ow-btn-primary" style={{ width: "100%" }}>
                {editing ? "Save changes" : "Save record"}
              </button>
              </form>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
