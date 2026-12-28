"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Plus, Trash2 } from "lucide-react";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Switch } from "@astryxdesign/core/Switch";
import { useAppState } from "@/components/AppProviders";
import { TAXONOMY } from "@/lib/categories";
import { exportRecordsCsv, exportRecordsXml, importAccounts, parseImportedRecords } from "@/lib/import-records";
import { NTFY_TOPIC_KEY, sendNtfyPing, syncLocalPaymentReminders } from "@/lib/native-plugins";
import { BANK_CSV_PRESETS, normalizeBankCsv } from "@/lib/smart-ledger";
import { formatMoney, localIsoDate, readLedger, recordStamp, saveLedger, savePreferences, saveScreenState } from "@/lib/storage";
import type { CollectionItem, ShoppingItem } from "@/lib/types";

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(s);
  });
}

function CodePreview({ value, isQr }: { value: string; isQr: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    let alive = true;
    const draw = async () => {
      try {
        if (isQr || /^[a-z]+:\/\//i.test(value)) {
          await loadScript("/vendor/qrcode.js");
          const qrFn = (window as any).qrcode;
          if (!alive || !ref.current || !qrFn) return;
          const qr = qrFn(0, "M");
          qr.addData(value);
          qr.make();
          ref.current.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
        } else {
          if (!alive || !ref.current) return;
          const digits = String(value || "").replace(/\D/g, "");
          if (!digits) {
            ref.current.innerHTML = `<span style="color:#535353;font-size:13px">Enter a numeric card number for Interleaved 2-of-5, or switch to QR code.</span>`;
            return;
          }
          // Real Interleaved 2 of 5 (ITF) barcode encoder matching legacy design/screens/app.js.
          const patterns = ["00110", "10001", "01001", "11000", "00101", "10100", "01100", "00011", "10010", "01010"];
          const data = digits.length % 2 ? `0${digits}` : digits;
          const widths = [1, 1, 1, 1];
          for (let i = 0; i < data.length; i += 2) {
            for (let j = 0; j < 5; j++) {
              widths.push(patterns[Number(data[i])][j] === "1" ? 3 : 1, patterns[Number(data[i + 1])][j] === "1" ? 3 : 1);
            }
          }
          widths.push(3, 1, 1);
          const totalW = widths.reduce((a, b) => a + b, 0);
          let cursor = 0;
          const rects = widths
            .map((w, i) => {
              const x = cursor;
              cursor += w;
              return i % 2 === 0 ? `<rect x="${x}" y="0" width="${w}" height="64" fill="#111111" />` : "";
            })
            .join("");
          ref.current.innerHTML = `<div style="display:grid;justify-items:center;gap:6px;width:100%"><svg viewBox="0 0 ${totalW} 64" preserveAspectRatio="none" style="width:100%;max-width:340px;height:68px;background:#fff">${rects}</svg><small style="color:#171717;font-family:monospace;font-size:12px">${data}</small></div>`;
        }
      } catch {}
    };
    void draw();
    return () => {
      alive = false;
    };
  }, [value, isQr]);
  return <div ref={ref} style={{ display: "grid", placeItems: "center", padding: 12, background: "#fff", borderRadius: 10 }} />;
}

export function LoyaltyCardsScreen() {
  const { screenState, refresh } = useAppState();
  const cards = screenState.collections?.loyalty || [];
  const [adding, setAdding] = useState(false);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [note, setNote] = useState("");
  const [isQr, setIsQr] = useState(false);
  const [scanStatus, setScanStatus] = useState("");
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  useEffect(() => () => stopCamera(), []);

  const decodeSource = async (source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement) => {
    await loadScript("/vendor/barcode-scanner.js").catch(() => {});
    const scanner = (window as any).barcodeScanner;
    if (scanner?.decode) {
      const hit = scanner.decode(source, { tryHarder: true, pad: 16, maxDim: 1400 });
      if (hit?.text) return hit;
    }
    if ("BarcodeDetector" in window) {
      try {
        const codes = await new (window as any).BarcodeDetector().detect(source);
        if (codes[0]?.rawValue) return { text: codes[0].rawValue, format: codes[0].format || "" };
      } catch {}
    }
    return null;
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanStatus("Camera unavailable here. Choose a photo or enter the number manually.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setScanning(true);
      setScanStatus("Point your camera at a barcode or QR code.");
      requestAnimationFrame(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          if (videoRef.current.readyState >= 2) {
            const hit = await decodeSource(videoRef.current);
            if (hit?.text) {
              setCardNumber(hit.text);
              setIsQr(/qr/i.test(hit.format || ""));
              setScanStatus(`Scanned (${hit.format || "code"}). Add a card name and save.`);
              stopCamera();
              return;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      });
    } catch {
      setScanStatus("Camera permission denied or unavailable. Choose a photo or type the card number.");
      stopCamera();
    }
  };

  const onPhotoPick = async (file?: File) => {
    if (!file) return;
    setScanStatus("Scanning photo…");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
      const hit = await decodeSource(img);
      if (hit?.text) {
        setCardNumber(hit.text);
        setIsQr(/qr/i.test(hit.format || ""));
        setScanStatus(`Found ${hit.format || "code"}. Review and save.`);
      } else {
        setScanStatus("No barcode or QR code found in this photo. Try a clearer image or enter the number manually.");
      }
    } catch {
      setScanStatus("Could not read this image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  if (adding) {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        <div className="ow-page-card" style={{ display: "grid", gap: 12 }}>
          <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Scan or enter card</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="ow-btn ow-btn-secondary" onClick={scanning ? stopCamera : startCamera}>
              <Camera size={16} />
              {scanning ? "Stop camera" : "Scan with camera"}
            </button>
            <label className="ow-btn ow-btn-secondary" style={{ cursor: "pointer" }}>
              Choose photo
              <input type="file" accept="image/*" hidden onChange={(e) => void onPhotoPick(e.target.files?.[0])} />
            </label>
          </div>
          {scanning && <video ref={videoRef} playsInline muted style={{ width: "100%", borderRadius: 10, maxHeight: 240, objectFit: "cover" }} />}
          {scanStatus && <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>{scanStatus}</p>}
        </div>

        <form
          className="ow-page-card"
          style={{ display: "grid", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!cardName.trim() || !cardNumber.trim()) return;
            const prev = screenState.collections?.loyalty || [];
            const next: CollectionItem[] = [
              ...prev.filter((c) => c.title !== cardName.trim() && c.title !== editingTitle),
              { title: cardName.trim(), fields: { "Card name": cardName.trim(), "Card number": cardNumber.trim(), Note: note.trim(), Kind: isQr ? "qr" : "barcode" } },
            ];
            saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), loyalty: next } });
            refresh();
            setAdding(false);
            setEditingTitle(null);
            setCardName("");
            setCardNumber("");
            setNote("");
          }}
        >
          <SegmentedControl label="Code type" value={isQr ? "qr" : "barcode"} onChange={(v) => setIsQr(v === "qr")}>
            <SegmentedControlItem value="barcode" label="Barcode" />
            <SegmentedControlItem value="qr" label="QR code" />
          </SegmentedControl>
          <label className="ow-field"><span>Card name</span><input className="ow-input" required value={cardName} onChange={(e) => setCardName(e.target.value)} /></label>
          <label className="ow-field"><span>Card number / QR data</span><input className="ow-input" required value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} /></label>
          <label className="ow-field"><span>Note (optional)</span><input className="ow-input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {cardNumber && <CodePreview value={cardNumber} isQr={isQr} />}
          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" className="ow-btn ow-btn-primary">{editingTitle ? "Save changes" : "Save card"}</button>
            <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { stopCamera(); setAdding(false); setEditingTitle(null); }}>Cancel</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {!cards.length ? (
        <section className="ow-surface-card"><strong>Keep your cards together</strong></section>
      ) : (
        cards.map((c) => (
          <div key={c.title} className="ow-page-card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong style={{ fontSize: 18 }}>{c.title}</strong>
                {c.fields?.Note && <div className="ow-muted" style={{ fontSize: 13 }}>{c.fields.Note}</div>}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="ow-btn ow-btn-secondary"
                  onClick={() => {
                    setEditingTitle(c.title);
                    setCardName(c.title);
                    setCardNumber(String(c.fields?.["Card number"] || ""));
                    setNote(String(c.fields?.Note || ""));
                    setIsQr(c.fields?.Kind === "qr");
                    setAdding(true);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="ow-btn ow-btn-danger-link"
                  onClick={() => {
                    if (!confirm(`Delete card "${c.title}"?`)) return;
                    saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), loyalty: cards.filter((x) => x.title !== c.title) } });
                    refresh();
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
            <CodePreview value={String(c.fields?.["Card number"] || "")} isQr={c.fields?.Kind === "qr"} />
          </div>
        ))
      )}
      <button type="button" className="ow-btn ow-btn-primary" onClick={() => setAdding(true)}>Add card</button>
    </div>
  );
}

export function ShoppingListsScreen() {
  const { preferences, screenState, refresh } = useAppState();
  const lists = screenState.collections?.shopping || [];
  const [active, setActive] = useState(screenState.lastList || lists[0]?.title || "Weekly shop");
  const [newListName, setNewListName] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");

  const items: ShoppingItem[] = screenState.items?.[active] || [];
  const total = items.reduce((s, i) => s + (Number(i.price) || 0), 0);

  const saveItems = (next: ShoppingItem[]) => {
    saveScreenState({
      ...screenState,
      lastList: active,
      collections: {
        ...(screenState.collections || {}),
        shopping: lists.some((l) => l.title === active) ? lists : [...lists, { title: active, fields: { Name: active } }],
      },
      items: { ...(screenState.items || {}), [active]: next },
    });
    refresh();
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="ow-scroll-row">
        {[...new Set([active, ...lists.map((l) => l.title)])].map((name) => (
          <button key={name} type="button" className="ow-chip" aria-pressed={name === active} onClick={() => setActive(name)}>
            {name}
          </button>
        ))}
      </div>

      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!itemName.trim()) return;
          saveItems([...items, { name: itemName.trim(), price: Number(itemPrice) || 0, done: false }]);
          setItemName("");
          setItemPrice("");
        }}
      >
        <strong style={{ fontSize: 18 }}>{active}</strong>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px auto", gap: 8 }}>
          <input className="ow-input" placeholder="Add item" required value={itemName} onChange={(e) => setItemName(e.target.value)} />
          <input className="ow-input" type="number" step="0.01" min="0" placeholder="Price" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} />
          <button type="submit" className="ow-btn ow-btn-primary" aria-label="Add item"><Plus size={18} /></button>
        </div>
        <div style={{ borderTop: "1px solid var(--rule)" }}>
          {items.map((it, idx) => (
            <div key={`${it.name}-${idx}`} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--rule)", gap: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", flex: 1 }}>
                <input
                  type="checkbox"
                  checked={Boolean(it.done)}
                  onChange={(e) => saveItems(items.map((x, i) => (i === idx ? { ...x, done: e.target.checked } : x)))}
                />
                <span style={{ textDecoration: it.done ? "line-through" : "none", opacity: it.done ? 0.6 : 1 }}>{it.name}</span>
              </label>
              <span className="ow-tabular ow-muted">{it.price ? formatMoney(Math.round(it.price * 100), preferences.currency) : ""}</span>
              <button type="button" className="ow-icon-btn" aria-label="Remove item" onClick={() => saveItems(items.filter((_, i) => i !== idx))}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong className="ow-tabular">Total · {formatMoney(Math.round(total * 100), preferences.currency)}</strong>
          <button
            type="button"
            className="ow-btn ow-btn-danger-link"
            onClick={() => {
              if (!confirm(`Delete shopping list "${active}"?`)) return;
              const nextItems = { ...(screenState.items || {}) };
              delete nextItems[active];
              const nextLists = lists.filter((l) => l.title !== active);
              saveScreenState({ ...screenState, items: nextItems, collections: { ...(screenState.collections || {}), shopping: nextLists } });
              setActive(nextLists[0]?.title || "Weekly shop");
              refresh();
            }}
          >
            Delete list
          </button>
        </div>
      </form>

      <form
        className="ow-surface-card"
        style={{ display: "flex", gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          const n = newListName.trim();
          if (!n) return;
          saveScreenState({ ...screenState, lastList: n, collections: { ...(screenState.collections || {}), shopping: [...lists.filter((l) => l.title !== n), { title: n, fields: { Name: n } }] } });
          setActive(n);
          setNewListName("");
          refresh();
        }}
      >
        <input className="ow-input" placeholder="New list name" value={newListName} onChange={(e) => setNewListName(e.target.value)} />
        <button type="submit" className="ow-btn ow-btn-secondary">Create</button>
      </form>
    </div>
  );
}

export function WarrantiesScreen() {
  const { screenState, refresh } = useAppState();
  const list = screenState.collections?.warranties || [];
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [term, setTerm] = useState("12 months");
  const [date, setDate] = useState(localIsoDate());

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          saveScreenState({
            ...screenState,
            collections: { ...(screenState.collections || {}), warranties: [...list.filter((w) => w.title !== name.trim() && w.title !== editingTitle), { title: name.trim(), fields: { Name: name.trim(), Term: term, Date: date } }] },
          });
          setEditingTitle(null);
          setName("");
          refresh();
        }}
      >
        <label className="ow-field"><span>Item name</span><input className="ow-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label className="ow-field"><span>Term</span><select className="ow-select" value={term} onChange={(e) => setTerm(e.target.value)}><option>12 months</option><option>24 months</option><option>36 months</option></select></label>
          <label className="ow-field"><span>Purchase date</span><input className="ow-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" className="ow-btn ow-btn-primary">{editingTitle ? "Save changes" : "Add warranty"}</button>
          {editingTitle && <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditingTitle(null); setName(""); }}>Cancel</button>}
        </div>
      </form>

      {list.map((w) => (
        <div key={w.title} className="ow-page-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div>
            <strong>{w.title}</strong>
            <div className="ow-muted" style={{ fontSize: 13 }}>{w.fields.Term} · Bought {w.fields.Date}</div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditingTitle(w.title); setName(w.title); setTerm(String(w.fields.Term || "12 months")); setDate(String(w.fields.Date || localIsoDate())); }}>Edit</button>
            <button
              type="button"
              className="ow-btn ow-btn-danger-link"
              onClick={() => {
                saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), warranties: list.filter((x) => x.title !== w.title) } });
                refresh();
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DebtsScreen() {
  const { preferences, screenState, masked, refresh } = useAppState();
  const [tab, setTab] = useState("Active");
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState("I lent");
  const [due, setDue] = useState("");
  const debts = screenState.collections?.debts || [];
  const filtered = debts.filter((d) => (d.fields?.Closed ? "Closed" : "Active") === tab);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <SegmentedControl label="Debt status" value={tab} onChange={setTab}>
        <SegmentedControlItem value="Active" label="Active" />
        <SegmentedControlItem value="Closed" label="Closed" />
      </SegmentedControl>
      {tab === "Active" && (
        <form
          className="ow-page-card"
          style={{ display: "grid", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !(Number(amount) > 0)) return;
            saveScreenState({
              ...screenState,
              collections: {
                ...(screenState.collections || {}),
                debts: [...debts.filter((x) => x.title !== name.trim() && x.title !== editingTitle), { title: name.trim(), fields: { Name: name.trim(), Kind: kind, Amount: Number(amount).toFixed(2), Currency: preferences.currency, "Due date": due, Closed: false } }],
              },
            });
            setEditingTitle(null);
            setName("");
            setAmount("");
            setDue("");
            refresh();
          }}
        >
          <SegmentedControl label="Direction" value={kind} onChange={setKind}>
            <SegmentedControlItem value="I lent" label="I lent" />
            <SegmentedControlItem value="I borrowed" label="I borrowed" />
          </SegmentedControl>
          <label className="ow-field"><span>Person or note</span><input className="ow-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label className="ow-field"><span>Amount ({preferences.currency})</span><input className="ow-input" type="number" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
            <label className="ow-field"><span>Due date</span><input className="ow-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="ow-btn ow-btn-primary">{editingTitle ? "Save changes" : "Save debt"}</button>
            {editingTitle && <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditingTitle(null); setName(""); setAmount(""); setDue(""); }}>Cancel</button>}
          </div>
        </form>
      )}
      {filtered.map((d) => (
        <div key={d.title} className="ow-page-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div>
            <strong>{d.title}</strong>
            <div className="ow-muted" style={{ fontSize: 13 }}>{d.fields.Kind} · {masked ? "****" : `${d.fields.Amount} ${d.fields.Currency || preferences.currency}`}{d.fields["Due date"] ? ` · Due ${d.fields["Due date"]}` : ""}</div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {!d.fields?.Closed && (
              <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditingTitle(d.title); setName(d.title); setAmount(String(d.fields.Amount || "")); setKind(String(d.fields.Kind || "I lent")); setDue(String(d.fields["Due date"] || "")); }}>
                Edit
              </button>
            )}
            <button
              type="button"
              className="ow-btn ow-btn-secondary"
              onClick={() => {
                saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), debts: debts.map((x) => (x.title === d.title ? { ...x, fields: { ...x.fields, Closed: !x.fields?.Closed } } : x)) } });
                refresh();
              }}
            >
              {d.fields?.Closed ? "Reopen" : "Mark repaid"}
            </button>
            <button
              type="button"
              className="ow-btn ow-btn-danger-link"
              onClick={() => {
                saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), debts: debts.filter((x) => x.title !== d.title) } });
                refresh();
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ImportsExportsScreen({ mode }: { mode: "import" | "export" }) {
  const { records, preferences, refresh } = useAppState();
  const [account, setAccount] = useState("All");
  const [type, setType] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [bankPreset, setBankPreset] = useState<string>("openwalley");
  const [taxYear, setTaxYear] = useState(String(new Date().getFullYear()));
  const [previewRows, setPreviewRows] = useState<any[] | null>(null);
  const [status, setStatus] = useState("");

  if (mode === "import") {
    return (
      <div style={{ display: "grid", gap: 16 }}>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          Choose a CSV or JSON file (up to 2 MB) to preview records before adding them to your ledger in <strong>{preferences.currency}</strong>.
        </p>
        <label className="ow-field">
          <span>Bank CSV preset</span>
          <select className="ow-select" value={bankPreset} onChange={(e) => setBankPreset(e.target.value)}>
            {BANK_CSV_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="ow-field">
          <span>Choose CSV or JSON</span>
          <input
            className="ow-input"
            type="file"
            accept=".csv,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file smaller than 2 MB.");
                const rawText = await file.text();
                const isJson = file.name.toLowerCase().endsWith(".json");
                const normalized = isJson ? rawText : normalizeBankCsv(rawText, bankPreset);
                const parsed = parseImportedRecords(normalized, isJson, preferences.currency, preferences.accounts);
                setPreviewRows(parsed);
                setStatus(`${parsed.length} records ready (${isJson ? "JSON" : BANK_CSV_PRESETS.find((p) => p.id === bankPreset)?.label}). Importing twice creates duplicates.`);
              } catch (err: any) {
                setPreviewRows(null);
                setStatus(err?.message || "Could not parse file.");
              }
            }}
          />
        </label>
        {previewRows && (
          <div className="ow-page-card" style={{ display: "grid", gap: 10 }}>
            <strong>{previewRows.length} records ready</strong>
            {previewRows.slice(0, 5).map((r) => (
              <div key={r.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span>{r.title} · {r.account}</span>
                <strong className="ow-tabular">{formatMoney(r.cents, preferences.currency)}</strong>
              </div>
            ))}
            <button
              type="button"
              className="ow-btn ow-btn-primary"
              onClick={() => {
                const nextAccounts = importAccounts(previewRows, preferences.accounts);
                saveLedger([...previewRows, ...readLedger()]);
                savePreferences({ ...preferences, accounts: nextAccounts });
                setPreviewRows(null);
                refresh();
                setStatus("Records imported into your ledger.");
              }}
            >
              Add records
            </button>
          </div>
        )}
        {status && <p role="status" className="ow-muted" style={{ margin: 0 }}>{status}</p>}
      </div>
    );
  }

  const filtered = records.filter((r) => {
    const stamp = (r.dateTime || `2026-12-${String(r.day || 1).padStart(2, "0")}`).slice(0, 10);
    if (account !== "All" && r.account !== account && r.destination !== account) return false;
    if (type !== "All" && (r.destination ? "Transfer" : r.cents > 0 ? "Income" : "Expense") !== type) return false;
    if (from && stamp < from) return false;
    if (to && stamp > to) return false;
    return true;
  });

  const yearRecords = records.filter((r) => !r.destination && r.category !== "Opening" && recordStamp(r).startsWith(`${taxYear}-`));
  const taxIncome = yearRecords.filter((r) => r.cents > 0).reduce((s, r) => s + r.cents, 0);
  const taxExpense = yearRecords.filter((r) => r.cents < 0).reduce((s, r) => s + -r.cents, 0);
  const byCategory = new Map<string, number>();
  for (const r of yearRecords) {
    if (r.cents < 0) {
      const k = r.label || r.category;
      byCategory.set(k, (byCategory.get(k) || 0) + -r.cents);
    }
  }
  const catRows = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const years = [...new Set([String(new Date().getFullYear()), ...records.map((r) => recordStamp(r).slice(0, 4)).filter((y) => /^\d{4}$/.test(y))])].sort().reverse();

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="ow-page-card ow-no-print" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label className="ow-field"><span>Account</span><select className="ow-select" value={account} onChange={(e) => setAccount(e.target.value)}><option>All</option>{preferences.accounts.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="ow-field"><span>Type</span><select className="ow-select" value={type} onChange={(e) => setType(e.target.value)}><option>All</option><option>Expense</option><option>Income</option><option>Transfer</option></select></label>
          <label className="ow-field"><span>From</span><input className="ow-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="ow-field"><span>To</span><input className="ow-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <span className="ow-muted ow-tabular" style={{ fontSize: 13 }}>{filtered.length} records match</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" className="ow-btn ow-btn-primary" onClick={() => exportRecordsCsv(filtered, preferences.currency)}>Export CSV</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => exportRecordsXml(filtered, preferences.currency)}>Excel XML</button>
          <button type="button" className="ow-btn ow-btn-secondary" onClick={() => window.print()}>Print / PDF</button>
          <a href="#193" className="ow-btn ow-btn-secondary">Encrypted backup</a>
        </div>
      </div>

      <section className="ow-page-card ow-print-report" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Year-end tax report · {taxYear}</h2>
            <span className="ow-muted" style={{ fontSize: 12 }}>Summary in {preferences.currency} ({yearRecords.length} entries)</span>
          </div>
          <div className="ow-no-print" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select className="ow-select" aria-label="Report year" value={taxYear} onChange={(e) => setTaxYear(e.target.value)} style={{ width: "auto" }}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button type="button" className="ow-btn ow-btn-secondary" onClick={() => window.print()}>
              Print report
            </button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
          <div className="ow-surface-card" style={{ display: "grid", gap: 2 }}>
            <span className="ow-muted" style={{ fontSize: 12 }}>Total income</span>
            <strong className="ow-tabular" style={{ fontSize: 18 }}>{formatMoney(taxIncome, preferences.currency)}</strong>
          </div>
          <div className="ow-surface-card" style={{ display: "grid", gap: 2 }}>
            <span className="ow-muted" style={{ fontSize: 12 }}>Total expenses</span>
            <strong className="ow-tabular" style={{ fontSize: 18 }}>{formatMoney(taxExpense, preferences.currency)}</strong>
          </div>
          <div className="ow-surface-card" style={{ display: "grid", gap: 2 }}>
            <span className="ow-muted" style={{ fontSize: 12 }}>Net</span>
            <strong className="ow-tabular" style={{ fontSize: 18 }}>
              {taxIncome - taxExpense < 0 ? "−" : ""}{formatMoney(Math.abs(taxIncome - taxExpense), preferences.currency)}
            </strong>
          </div>
        </div>
        {catRows.length > 0 && (
          <div style={{ borderTop: "1px solid var(--rule)" }}>
            {catRows.map(([cat, cents]) => (
              <div key={cat} style={{ display: "flex", justifyContent: "space-between", padding: "8px 2px", borderBottom: "1px solid var(--rule)", fontSize: 14 }}>
                <span>{cat}</span>
                <strong className="ow-tabular">{formatMoney(cents, preferences.currency)}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function CategoriesScreen() {
  const { screenState, refresh } = useAppState();
  const [newSub, setNewSub] = useState<Record<string, string>>({});
  const hiddenGroups: string[] = Array.isArray((screenState.forms as any)?.hiddenCategories)
    ? (screenState.forms as any).hiddenCategories
    : [];

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {Object.entries(TAXONOMY).map(([group, info]) => {
        const key = `sub-${group}`;
        const customSubs: CollectionItem[] = screenState.collections?.[key] || [];
        const hidden = hiddenGroups.includes(group);
        return (
          <details key={group} className="ow-details">
            <summary>
              <span style={{ opacity: hidden ? 0.5 : 1 }}>{group}</span>
              <span className="ow-muted" style={{ fontSize: 12, marginLeft: "auto", marginRight: 10 }}>
                {hidden ? "Hidden" : info.nature}
              </span>
            </summary>
            <div style={{ display: "grid", gap: 12, paddingBottom: 14 }}>
              <Switch
                label="Show category"
                value={!hidden}
                onChange={(show) => {
                  const next = show ? hiddenGroups.filter((g) => g !== group) : [...new Set([...hiddenGroups, group])];
                  saveScreenState({ ...screenState, forms: { ...(screenState.forms || {}), hiddenCategories: next } as any });
                  refresh();
                }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {info.items.map((item) => (
                  <span key={item} className="ow-chip" style={{ minHeight: 34, cursor: "default" }}>{item}</span>
                ))}
                {customSubs.map((sub) => (
                  <button
                    key={sub.title}
                    type="button"
                    className="ow-chip"
                    style={{ minHeight: 34, gap: 6 }}
                    title="Remove custom subcategory"
                    onClick={() => {
                      saveScreenState({
                        ...screenState,
                        collections: { ...(screenState.collections || {}), [key]: customSubs.filter((s) => s.title !== sub.title) },
                      });
                      refresh();
                    }}
                  >
                    {sub.title} ×
                  </button>
                ))}
              </div>
              <form
                style={{ display: "flex", gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = (newSub[group] || "").trim();
                  if (!val) return;
                  saveScreenState({
                    ...screenState,
                    collections: {
                      ...(screenState.collections || {}),
                      [key]: [...customSubs.filter((s) => s.title !== val), { title: val, fields: { Name: val } }],
                    },
                  });
                  setNewSub({ ...newSub, [group]: "" });
                  refresh();
                }}
              >
                <input
                  className="ow-input"
                  placeholder="Add subcategory"
                  value={newSub[group] || ""}
                  onChange={(e) => setNewSub({ ...newSub, [group]: e.target.value })}
                />
                <button type="submit" className="ow-btn ow-btn-secondary">Add</button>
              </form>
            </div>
          </details>
        );
      })}
    </div>
  );
}

export function SimpleCollectionScreen({
  collection,
  title,
  placeholder,
  extraFields,
}: {
  collection: string;
  title: string;
  placeholder: string;
  extraFields?: { key: string; label: string }[];
}) {
  const { screenState, refresh } = useAppState();
  const list = screenState.collections?.[collection] || [];
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [extras, setExtras] = useState<Record<string, string>>({});

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          saveScreenState({
            ...screenState,
            collections: {
              ...(screenState.collections || {}),
              [collection]: [...list.filter((i) => i.title !== name.trim() && i.title !== editingTitle), { title: name.trim(), fields: { Name: name.trim(), ...extras } }],
            },
          });
          setEditingTitle(null);
          setName("");
          setExtras({});
          refresh();
        }}
      >
        <label className="ow-field"><span>{title}</span><input className="ow-input" required placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} /></label>
        {extraFields?.map((f) => (
          <label key={f.key} className="ow-field">
            <span>{f.label}</span>
            <input className="ow-input" value={extras[f.key] || ""} onChange={(e) => setExtras({ ...extras, [f.key]: e.target.value })} />
          </label>
        ))}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" className="ow-btn ow-btn-primary">{editingTitle ? "Save changes" : "Save"}</button>
          {editingTitle && <button type="button" className="ow-btn ow-btn-secondary" onClick={() => { setEditingTitle(null); setName(""); setExtras({}); }}>Cancel</button>}
        </div>
      </form>
      <div style={{ borderTop: "1px solid var(--rule)" }}>
        {list.map((i) => (
          <div key={i.title} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 4px", borderBottom: "1px solid var(--rule)", gap: 8, flexWrap: "wrap" }}>
            <div>
              <strong>{i.title}</strong>
              {extraFields?.map((f) => i.fields?.[f.key] ? <div key={f.key} className="ow-muted" style={{ fontSize: 12 }}>{f.label}: {i.fields[f.key]}</div> : null)}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="ow-btn ow-btn-secondary"
                onClick={() => {
                  setEditingTitle(i.title);
                  setName(i.title);
                  const nextExtras: Record<string, string> = {};
                  extraFields?.forEach((f) => { nextExtras[f.key] = String(i.fields?.[f.key] || ""); });
                  setExtras(nextExtras);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="ow-btn ow-btn-danger-link"
                onClick={() => {
                  saveScreenState({ ...screenState, collections: { ...(screenState.collections || {}), [collection]: list.filter((x) => x.title !== i.title) } });
                  refresh();
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PreferencesTogglesScreen({ id }: { id: 58 | 60 }) {
  const { screenState, refresh } = useAppState();
  const [ntfyUrl, setNtfyUrl] = useState("");
  const [pushStatus, setPushStatus] = useState("");

  useEffect(() => {
    if (id !== 58) return;
    try {
      setNtfyUrl(localStorage.getItem(NTFY_TOPIC_KEY) || "");
    } catch {}
  }, [id]);

  const keys =
    id === 58
      ? ["Daily reminder", "Accounts", "Unconfirmed records", "Budgets", "Planned payments", "Debts", "Imports", "Income", "Currency rate updates"]
      : ["Use decimals", "Launch on dashboard", "Allow rate updates"];
  const saved = screenState.forms?.[id] || {};

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="ow-page-card" style={{ display: "grid", gap: 14 }}>
        {keys.map((k) => (
          <Switch
            key={k}
            label={k}
            value={saved[k] !== false}
            onChange={(val) => {
              saveScreenState({ ...screenState, forms: { ...(screenState.forms || {}), [id]: { ...saved, [k]: val } } });
              refresh();
            }}
          />
        ))}
      </div>

      {id === 58 && (
        <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Optional bill push alerts (ntfy.sh)</h2>
            <p className="ow-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              Opt-in HTTPS webhook for free bill pings on any device (e.g. https://ntfy.sh/your-private-topic). Leave blank to stay 100% local.
            </p>
          </div>
          <label className="ow-field">
            <span>Topic URL</span>
            <input
              className="ow-input"
              type="url"
              placeholder="https://ntfy.sh/openwalley-example"
              value={ntfyUrl}
              onChange={(e) => {
                setNtfyUrl(e.target.value);
                try {
                  if (e.target.value.trim()) localStorage.setItem(NTFY_TOPIC_KEY, e.target.value.trim());
                  else localStorage.removeItem(NTFY_TOPIC_KEY);
                } catch {}
              }}
            />
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="ow-btn ow-btn-secondary"
              disabled={!ntfyUrl.trim()}
              onClick={async () => {
                setPushStatus("Sending test alert…");
                const ok = await sendNtfyPing(ntfyUrl, "OpenWalley", "Test bill reminder from your local ledger.");
                setPushStatus(ok ? "Test alert sent." : "Could not send — check that the URL uses https://host/topic.");
              }}
            >
              Send test alert
            </button>
            <button
              type="button"
              className="ow-btn ow-btn-secondary"
              onClick={async () => {
                const count = await syncLocalPaymentReminders(screenState.collections?.payments || []);
                setPushStatus(
                  count
                    ? `Scheduled ${count} native OS reminder${count === 1 ? "" : "s"}.`
                    : "OS reminders run in the installed Android/iOS app (on web, use Download .ics inside Planned payments).",
                );
              }}
            >
              Sync OS reminders
            </button>
          </div>
          {pushStatus && <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>{pushStatus}</p>}
        </section>
      )}
    </div>
  );
}
