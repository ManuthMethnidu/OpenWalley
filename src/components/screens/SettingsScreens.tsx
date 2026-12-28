"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarClock,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Info,
  Landmark,
  PieChart,
  ReceiptText,
  Shield,
  ShoppingBasket,
  SlidersHorizontal,
  Star,
  Target,
  TrendingUp,
  Upload,
  Wallet,
} from "lucide-react";
import { Switch } from "@astryxdesign/core/Switch";
import { useAppState } from "@/components/AppProviders";
import { readLockConfig } from "@/components/LockGate";
import { DeleteLedgerDialog } from "@/components/screens/DeleteLedgerDialog";
import { decryptBackup, exportEncryptedBackup, restoreBackupPayload } from "@/lib/backup";
import { TAXONOMY } from "@/lib/categories";
import {
  APP_VERSION,
  compareVersions,
  isNativeCapacitor,
  isSyncAvailable,
  loadQuickLinks,
  playSaveSound,
  saveProfile,
  saveQuickLinks,
  SIGNED_OUT_KEY,
  SYNC_EMAIL_KEY,
} from "@/lib/storage";

const REPO_URL = "https://github.com/ManuthMethnidu/OpenWalley";

function NavRow({
  label,
  meta,
  href,
  onClick,
  icon,
  highlight = false,
  danger = false,
}: {
  label: string;
  meta?: string;
  href?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  highlight?: boolean;
  danger?: boolean;
}) {
  const content = (
    <>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        {icon && <span className="ow-muted" style={{ display: "inline-flex", flex: "none" }}>{icon}</span>}
        <span style={{ color: danger ? "var(--danger)" : "var(--ink)", fontWeight: 500 }}>{label}</span>
      </span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flex: "none" }}>
        {meta && (
          <span
            className="ow-tabular"
            style={{
              fontSize: 12,
              padding: "3px 8px",
              borderRadius: 999,
              border: "1px solid var(--rule)",
              background: highlight ? "var(--ink)" : "var(--surface)",
              color: highlight ? "var(--page)" : "var(--quiet)",
            }}
          >
            {meta}
          </span>
        )}
        <ChevronRight size={16} strokeWidth={1.8} className="ow-muted" aria-hidden="true" />
      </span>
    </>
  );

  if (href) {
    if (href.startsWith("#")) {
      return (
        <a href={href} className="ow-menu-row">
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className="ow-menu-row">
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className="ow-menu-row" onClick={onClick}>
      {content}
    </button>
  );
}

export function MenuScreen() {
  const ledgerCards = [
    { name: "Home", href: "/home", icon: <Wallet size={20} strokeWidth={1.75} /> },
    { name: "Records", href: "/home?view=records", icon: <ReceiptText size={20} strokeWidth={1.75} /> },
    { name: "Accounts", href: "#3", icon: <Landmark size={20} strokeWidth={1.75} /> },
    { name: "Statistics", href: "#140", icon: <BarChart3 size={20} strokeWidth={1.75} /> },
  ];

  const planningRows = [
    { name: "Budgets", href: "#114", icon: <PieChart size={18} strokeWidth={1.75} /> },
    { name: "Planned payments", href: "#118", icon: <CalendarClock size={18} strokeWidth={1.75} /> },
    { name: "Goals", href: "#85", icon: <Target size={18} strokeWidth={1.75} /> },
    { name: "Debts", href: "#96", icon: <Landmark size={18} strokeWidth={1.75} /> },
    { name: "Investments", href: "#30", icon: <TrendingUp size={18} strokeWidth={1.75} /> },
  ];

  const toolRows = [
    { name: "Shopping lists", href: "#78", icon: <ShoppingBasket size={18} strokeWidth={1.75} /> },
    { name: "Warranties", href: "#76", icon: <Shield size={18} strokeWidth={1.75} /> },
    { name: "Loyalty cards", href: "#72", icon: <CreditCard size={18} strokeWidth={1.75} /> },
    { name: "Currency rates", href: "#70", icon: <TrendingUp size={18} strokeWidth={1.75} /> },
    { name: "Imports", href: "#68", icon: <Upload size={18} strokeWidth={1.75} /> },
    { name: "Exports", href: "#67", icon: <Download size={18} strokeWidth={1.75} /> },
  ];

  const morePrefs = [
    { name: "Notifications", href: "#167", icon: <Clock size={18} strokeWidth={1.75} /> },
    { name: "Replay onboarding", href: "/?tour=1", icon: <Wallet size={18} strokeWidth={1.75} /> },
    { name: "About OpenWalley", href: "#194", icon: <Info size={18} strokeWidth={1.75} /> },
  ];

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <h1 style={{ margin: 0, font: "650 32px/1.1 var(--heading)" }}>Menu</h1>

      <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, font: "600 14px var(--body)", color: "var(--quiet)" }}>Ledger</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          {ledgerCards.map((c) => {
            const inner = (
              <>
                <span className="ow-muted">{c.icon}</span>
                <strong style={{ fontSize: 15, fontWeight: 600 }}>{c.name}</strong>
              </>
            );
            const cardStyle = { textDecoration: "none", color: "var(--ink)", display: "grid", gap: 10, minHeight: 84, alignContent: "center" } as const;
            return c.href.startsWith("#") ? (
              <a key={c.name} href={c.href} className="ow-surface-card" style={cardStyle}>
                {inner}
              </a>
            ) : (
              <Link key={c.name} href={c.href} className="ow-surface-card" style={cardStyle}>
                {inner}
              </Link>
            );
          })}
        </div>
      </section>

      <section style={{ display: "grid", gap: 6 }}>
        <h2 style={{ margin: 0, font: "600 14px var(--body)", color: "var(--quiet)" }}>Planning</h2>
        <div style={{ borderTop: "1px solid var(--rule)" }}>
          {planningRows.map((r) => (
            <NavRow key={r.name} label={r.name} href={r.href} icon={r.icon} />
          ))}
        </div>
      </section>

      <div style={{ borderTop: "1px solid var(--rule)" }}>
        <NavRow label="Settings" href="#1" icon={<SlidersHorizontal size={18} strokeWidth={1.75} />} />
      </div>

      <details className="ow-details">
        <summary>
          <span>Tools</span>
          <span className="ow-muted ow-tabular" style={{ fontSize: 13, marginLeft: "auto", marginRight: 10 }}>{toolRows.length}</span>
        </summary>
        <div style={{ paddingBottom: 8 }}>
          {toolRows.map((r) => (
            <NavRow key={r.name} label={r.name} href={r.href} icon={r.icon} />
          ))}
        </div>
      </details>

      <details className="ow-details">
        <summary>
          <span>More preferences</span>
          <span className="ow-muted ow-tabular" style={{ fontSize: 13, marginLeft: "auto", marginRight: 10 }}>{morePrefs.length}</span>
        </summary>
        <div style={{ paddingBottom: 8 }}>
          {morePrefs.map((r) => (
            <NavRow key={r.name} label={r.name} href={r.href} icon={r.icon} />
          ))}
        </div>
      </details>
    </div>
  );
}

export function SettingsWorkbench() {
  const { dark, toggleTheme, masked, setMasked, soundEnabled, setSoundEnabled, usageConsent, setUsageConsent, preferences, profile, screenState } = useAppState();
  const [soundStatus, setSoundStatus] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [syncEmail, setSyncEmail] = useState("");
  const [lockText, setLockText] = useState("Off");
  const [lockActive, setLockActive] = useState(false);
  const [pinCount, setPinCount] = useState(0);

  useEffect(() => {
    try {
      if (!localStorage.getItem(SIGNED_OUT_KEY)) setSyncEmail(localStorage.getItem(SYNC_EMAIL_KEY) || "");
    } catch {}
    const cfg = readLockConfig();
    setLockActive(Boolean(cfg));
    setLockText(cfg ? (cfg.device ? "PIN & device" : "PIN active") : "Off");
    setPinCount(loadQuickLinks().pins.length);
  }, []);

  const personName = profile?.name?.trim() || "";
  const syncNote = !isSyncAvailable()
    ? "Stored locally in this browser"
    : syncEmail
      ? `Signed in as ${syncEmail}`
      : "Local ledger in this browser";

  const countText = (key: string, unit: string, fallback: string) => {
    const n = screenState.collections?.[key]?.length || 0;
    return n ? `${n} ${unit}` : fallback;
  };

  return (
    <div style={{ display: "grid", gap: 22, minWidth: 0 }}>
      <section className="ow-surface-card" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: "var(--ink)",
                color: "var(--page)",
                display: "grid",
                placeItems: "center",
                font: "650 20px var(--heading)",
                flex: "none",
              }}
            >
              {personName ? personName[0].toUpperCase() : <Wallet size={22} strokeWidth={1.8} />}
            </div>
            <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
              <h2 style={{ margin: 0, font: "650 22px/1.15 var(--heading)" }}>{personName || "Local ledger"}</h2>
              <span className="ow-muted" style={{ fontSize: 13, overflowWrap: "anywhere" }}>{syncNote}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <a href="#2" className="ow-btn ow-btn-primary">
              {personName ? "Edit profile" : "Set up profile"}
            </a>
            {isSyncAvailable() && (
              <Link href="/sync" className="ow-btn ow-btn-secondary">
                {syncEmail ? "Manage sync" : "Account & sync"}
              </Link>
            )}
          </div>
        </div>
        <div className="ow-scroll-row" aria-label="Ledger summary">
          <a href="#56" className="ow-chip" style={{ gap: 6 }}>
            <span className="ow-muted">Currency</span>
            <strong>{preferences.currency}</strong>
          </a>
          <a href="#3" className="ow-chip" style={{ gap: 6 }}>
            <span className="ow-muted">Accounts</span>
            <strong className="ow-tabular">{preferences.accounts.length}</strong>
          </a>
          <a href="#59" className="ow-chip" aria-pressed={lockActive} style={{ gap: 6 }}>
            <span style={{ opacity: 0.78 }}>Screen lock</span>
            <strong>{lockText}</strong>
          </a>
        </div>
      </section>

      <div className="ow-settings-grid">
        <aside style={{ display: "grid", gap: 20, minWidth: 0 }}>
          <section style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>This device</h2>
            <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>Preferences stored only in this browser.</p>
            <div className="ow-page-card" style={{ display: "grid", gap: 16 }}>
              <Switch label="Dark mode" value={dark} onChange={() => toggleTheme()} />
              <Switch label="Hide amounts" value={masked} onChange={(v) => setMasked(v)} />
              <Switch label="Desktop save sound" value={soundEnabled} onChange={(v) => setSoundEnabled(v)} />
              <Switch label="Anonymous usage counts" value={usageConsent} onChange={(v) => setUsageConsent(v)} />
              {soundEnabled && (
                <button
                  type="button"
                  className="ow-btn ow-btn-secondary"
                  onClick={() => {
                    playSaveSound();
                    setSoundStatus("Sound preview played.");
                  }}
                >
                  Preview chime
                </button>
              )}
              {soundStatus && (
                <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
                  {soundStatus}
                </p>
              )}
            </div>
          </section>

          <section style={{ display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Device shortcuts</h2>
            <div style={{ borderTop: "1px solid var(--rule)" }}>
              <NavRow label="Home quick links" meta={`${pinCount} of 4 pinned`} href="#quick-links" />
              <NavRow label="Replay onboarding" meta="6 slides" href="/?tour=1" />
            </div>
          </section>
        </aside>

        <div style={{ display: "grid", gap: 24, minWidth: 0 }}>
          <section style={{ display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Ledger &amp; automation</h2>
            <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>Accounts, currencies, categories, and automatic rules.</p>
            <div style={{ borderTop: "1px solid var(--rule)" }}>
              <NavRow label="Accounts" meta={`${preferences.accounts.length} active`} href="#3" />
              <NavRow label="Currencies" meta={preferences.currency} href="#56" />
              <NavRow label="Categories" meta={`${Object.keys(TAXONOMY).length} groups`} href="#5" />
              <NavRow label="Labels" meta={countText("labels", "saved", "Tags")} href="#27" />
              <NavRow label="Templates" meta={countText("templates", "saved", "Quick entries")} href="#40" />
              <NavRow label="Filters" meta="Search presets" href="#45" />
              <NavRow label="Automatic rules" meta={countText("rules", "saved", "Categorization")} href="#47" />
            </div>
          </section>

          <section style={{ display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Privacy, backups &amp; alerts</h2>
            <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>Screen protection, encrypted portability, and system settings.</p>
            <div style={{ borderTop: "1px solid var(--rule)" }}>
              <NavRow label="Security" meta={lockText} href="#59" highlight={lockActive} />
              <NavRow label="Backup and recovery" meta=".owbak archive" href="#193" />
              <NavRow label="Personal data & privacy" meta="Device storage" href="#61" />
              <NavRow label="Notifications" meta="Alerts & reminders" href="#58" />
              <NavRow label="Advanced settings" meta="Format & cycles" href="#60" />
              <NavRow label="Delete local ledger" meta="Reset device" onClick={() => setDeleteOpen(true)} danger />
            </div>
          </section>

          <section style={{ display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Project &amp; legal</h2>
            <div style={{ borderTop: "1px solid var(--rule)" }}>
              <NavRow label="About OpenWalley" meta="Star on GitHub" href="#194" />
              <NavRow label="Design system" meta="Tokens" href="/system" />
              <NavRow label="Cookies and privacy" meta="Local policy" href="/cookies" />
            </div>
          </section>
        </div>
      </div>

      <DeleteLedgerDialog isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </div>
  );
}

export function AboutScreen() {
  const [status, setStatus] = useState("Check if a newer OpenWalley release or offline web build is available.");
  const [checking, setChecking] = useState(false);
  const [updateUrl, setUpdateUrl] = useState("");
  const [updateTag, setUpdateTag] = useState("");
  const [reloadReady, setReloadReady] = useState(false);

  const checkUpdates = async () => {
    setChecking(true);
    setStatus("Checking for updates…");
    setUpdateUrl("");
    setUpdateTag("");
    setReloadReady(false);
    try {
      if (!isNativeCapacitor() && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            setReloadReady(true);
            setStatus("A newer web version is ready.");
            return;
          }
        }
      }
      const res = await fetch("https://api.github.com/repos/ManuthMethnidu/OpenWalley/releases/latest", {
        headers: { Accept: "application/vnd.github+json" },
        signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8000) : undefined,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const latest = String(data?.tag_name || "");
      if (latest && compareVersions(latest, APP_VERSION) > 0) {
        setStatus(`Version ${latest} is available (you have v${APP_VERSION}).`);
        setUpdateTag(latest);
        setUpdateUrl(data.html_url || `${REPO_URL}/releases/latest`);
      } else if (latest) {
        setStatus(`You are up to date (v${APP_VERSION}).`);
      } else {
        setStatus("Could not determine the latest release version.");
      }
    } catch {
      setStatus("Could not check for updates right now. Try again when connected.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="ow-surface-card" style={{ display: "grid", gap: 10 }}>
        <strong style={{ font: "650 28px/1.1 var(--heading)", letterSpacing: "-0.03em" }}>OpenWalley</strong>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          A local-first personal finance ledger built to keep your accounts, budgets, and records fast and readable offline, with optional encrypted sync when you want it.
        </p>
      </section>

      <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Star OpenWalley on GitHub</h2>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          OpenWalley is open-source software released under AGPL-3.0. If it helps you stay on top of your money, leaving a star on GitHub helps others find the project.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="ow-btn ow-btn-primary">
            <Star size={17} strokeWidth={1.9} />
            Star on GitHub
          </a>
          <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener noreferrer" className="ow-btn ow-btn-secondary">
            Report an issue
          </a>
        </div>
      </section>

      <section className="ow-page-card" style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Updates</h2>
        <p role="status" className="ow-muted" style={{ margin: 0, lineHeight: 1.5 }}>
          {status}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="ow-btn ow-btn-secondary" disabled={checking} onClick={checkUpdates}>
            Check for updates
          </button>
          {reloadReady && (
            <button type="button" className="ow-btn ow-btn-primary" onClick={() => location.reload()}>
              Reload to update
            </button>
          )}
          {updateUrl && (
            <a href={updateUrl} target="_blank" rel="noopener noreferrer" className="ow-btn ow-btn-primary">
              Download {updateTag}
            </a>
          )}
        </div>
      </section>

      <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
        {[
          ["Version", APP_VERSION],
          ["Repository", "ManuthMethnidu/OpenWalley"],
          ["License", "AGPL-3.0-only"],
          ["Storage", "On this device (optional hosted sync)"],
        ].map(([k, v]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "1px solid var(--rule)", paddingBottom: 8 }}>
            <span className="ow-muted">{k}</span>
            {k === "Repository" ? (
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" style={{ color: "var(--ink)" }}>
                {v}
              </a>
            ) : (
              <strong className="ow-tabular" style={{ textAlign: "right" }}>{v}</strong>
            )}
          </div>
        ))}
      </section>

      <section style={{ borderTop: "1px solid var(--rule)" }}>
        <NavRow label="Design system" href="/system" />
        <NavRow label="Cookies and privacy" href="/cookies" />
        <NavRow label="Backup and recovery" href="#193" />
        {isSyncAvailable() && <NavRow label="Account & sync" href="/sync" />}
      </section>
    </div>
  );
}

export function BackupScreen() {
  const { refresh } = useAppState();
  const [exportPw, setExportPw] = useState("");
  const [exportConfirm, setExportConfirm] = useState("");
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restorePw, setRestorePw] = useState("");
  const [preview, setPreview] = useState<any>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
        Export an encrypted `.owbak` archive containing your records, accounts, plans, loans, and receipt photos using PBKDF2-SHA256 (250,000 iterations) and AES-GCM-256.
      </p>

      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (exportPw !== exportConfirm) {
            setStatus("Passphrases do not match.");
            return;
          }
          setBusy(true);
          try {
            await exportEncryptedBackup(exportPw);
            setExportPw("");
            setExportConfirm("");
            setStatus("Encrypted backup downloaded.");
          } catch (err: any) {
            setStatus(err?.message || "Could not create backup.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Create encrypted backup</h2>
        <label className="ow-field">
          <span>Passphrase (8+ characters)</span>
          <input className="ow-input" type="password" minLength={8} required value={exportPw} onChange={(e) => setExportPw(e.target.value)} />
        </label>
        <label className="ow-field">
          <span>Confirm passphrase</span>
          <input className="ow-input" type="password" minLength={8} required value={exportConfirm} onChange={(e) => setExportConfirm(e.target.value)} />
        </label>
        <button type="submit" className="ow-btn ow-btn-primary" disabled={busy}>
          Download .owbak backup
        </button>
      </form>

      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!restoreFile || busy) return;
          setBusy(true);
          try {
            const payload = await decryptBackup(restoreFile, restorePw);
            setPreview(payload);
            setStatus("Backup unlocked. Review and confirm restore below.");
          } catch (err: any) {
            setPreview(null);
            setStatus(err?.message || "Could not decrypt backup.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 style={{ margin: 0, font: "650 20px var(--heading)" }}>Restore backup</h2>
        <label className="ow-field">
          <span>Choose .owbak file</span>
          <input
            className="ow-input"
            type="file"
            accept=".owbak,application/octet-stream,application/json"
            onChange={(e) => {
              setRestoreFile(e.target.files?.[0] || null);
              setPreview(null);
            }}
          />
        </label>
        <label className="ow-field">
          <span>Passphrase</span>
          <input className="ow-input" type="password" required value={restorePw} onChange={(e) => setRestorePw(e.target.value)} />
        </label>
        <button type="submit" className="ow-btn ow-btn-secondary" disabled={busy || !restoreFile}>
          Decrypt and preview
        </button>
        {preview && (
          <div className="ow-surface-card" style={{ display: "grid", gap: 10 }}>
            <strong>Backup ready to restore</strong>
            <span className="ow-muted ow-tabular" style={{ fontSize: 13 }}>
              {Array.isArray(preview.records) ? preview.records.length : 0} records · {Object.keys(preview.receipts || {}).length} receipts · {String(preview.exportedAt || "").slice(0, 10)}
            </span>
            <button
              type="button"
              className="ow-btn ow-btn-primary"
              disabled={busy}
              onClick={async () => {
                if (!confirm("Replace local device data with this backup?")) return;
                setBusy(true);
                try {
                  await restoreBackupPayload(preview);
                  refresh();
                  setPreview(null);
                  setStatus("Backup restored on this device.");
                } catch {
                  setStatus("Restore failed. Check browser storage.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Restore backup
            </button>
          </div>
        )}
      </form>

      {status && (
        <p role="status" className="ow-muted" style={{ margin: 0 }}>
          {status}
        </p>
      )}
    </div>
  );
}

export function ProfileScreen() {
  const { profile, refresh } = useAppState();
  const [name, setName] = useState(profile?.name || "");
  const [age, setAge] = useState(profile?.age ? String(profile.age) : "");
  const [status, setStatus] = useState("");

  useEffect(() => {
    setName(profile?.name || "");
    setAge(profile?.age ? String(profile.age) : "");
  }, [profile]);

  return (
    <form
      className="ow-page-card"
      style={{ display: "grid", gap: 14 }}
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed || trimmed.length > 32) {
          setStatus("Enter a name up to 32 characters.");
          return;
        }
        if (age && (!/^\d+$/.test(age) || Number(age) < 1 || Number(age) > 120)) {
          setStatus("Enter a valid age (1–120), or leave empty.");
          return;
        }
        saveProfile({ ...(profile || {}), name: trimmed, age: age || null });
        refresh();
        setStatus("Profile saved on this device.");
      }}
    >
      <label className="ow-field">
        <span>Name</span>
        <input className="ow-input" maxLength={32} required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="ow-field">
        <span>Age (optional)</span>
        <input className="ow-input" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
      </label>
      <button type="submit" className="ow-btn ow-btn-primary">
        Save profile
      </button>
      {status && <p role="status" className="ow-muted" style={{ margin: 0 }}>{status}</p>}
    </form>
  );
}

export function PrivacyScreen() {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [storageInfo, setStorageInfo] = useState<{ persisted: boolean | null; usedMb: string; quotaMb: string; cachedCount: number | null }>({
    persisted: null,
    usedMb: "",
    quotaMb: "",
    cachedCount: null,
  });
  const [persistMsg, setPersistMsg] = useState("");

  const refreshStorage = async () => {
    try {
      const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
      const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      let cachedCount: number | null = null;
      if ("caches" in window) {
        const keys = await caches.keys();
        const owKey = keys.find((k) => k.startsWith("openwalley-shell-"));
        if (owKey) {
          const cache = await caches.open(owKey);
          cachedCount = (await cache.keys()).length;
        }
      }
      setStorageInfo({
        persisted,
        usedMb: est?.usage !== undefined ? (est.usage / (1024 * 1024)).toFixed(2) : "",
        quotaMb: est?.quota !== undefined ? (est.quota / (1024 * 1024)).toFixed(0) : "",
        cachedCount,
      });
    } catch {}
  };

  useEffect(() => {
    void refreshStorage();
  }, []);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
        Receipt photos and local records stay on this device. Optional hosted sync uploads only records, currency, and account names to your encrypted account vault.
      </p>

      <section className="ow-page-card" style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, font: "650 18px var(--heading)" }}>Offline cache &amp; persistent storage</h2>
        <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <span className="ow-muted">Persistent storage</span>
            <strong>{storageInfo.persisted === null ? "Unavailable" : storageInfo.persisted ? "Protected" : "Standard"}</strong>
          </div>
          {storageInfo.usedMb && (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span className="ow-muted">Device storage used</span>
              <strong className="ow-tabular">{storageInfo.usedMb} MB{storageInfo.quotaMb ? ` / ${storageInfo.quotaMb} MB` : ""}</strong>
            </div>
          )}
          {storageInfo.cachedCount !== null && (
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span className="ow-muted">Cached app files</span>
              <strong className="ow-tabular">{storageInfo.cachedCount} files offline</strong>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            className="ow-btn ow-btn-secondary"
            onClick={async () => {
              try {
                const granted = await navigator.storage?.persist?.();
                setPersistMsg(granted ? "Persistent storage granted — the browser will avoid evicting your ledger." : "Browser kept standard storage. Installing the PWA helps protect local data.");
                await refreshStorage();
              } catch {
                setPersistMsg("Persistent storage request unavailable here.");
              }
            }}
          >
            Protect local storage
          </button>
          {"serviceWorker" in (typeof navigator !== "undefined" ? navigator : {}) && (
            <button
              type="button"
              className="ow-btn ow-btn-secondary"
              onClick={async () => {
                try {
                  const reg = await navigator.serviceWorker.getRegistration();
                  await reg?.update();
                  await refreshStorage();
                  setPersistMsg("Offline app cache checked.");
                } catch {
                  setPersistMsg("Offline cache requires HTTPS or localhost.");
                }
              }}
            >
              Refresh offline cache
            </button>
          )}
        </div>
        {persistMsg && <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 13 }}>{persistMsg}</p>}
      </section>

      <section style={{ borderTop: "1px solid var(--rule)" }}>
        <NavRow label="Cookies and privacy" href="/cookies" />
        <NavRow label="Export records" href="#67" />
        <NavRow label="Encrypted backup" href="#193" />
      </section>
      <div className="ow-danger-divider" style={{ justifyContent: "flex-start" }}>
        <button type="button" className="ow-btn ow-btn-danger-link" onClick={() => setDeleteOpen(true)}>
          Delete local ledger
        </button>
      </div>
      <DeleteLedgerDialog isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </div>
  );
}

export function QuickLinksSettingsScreen() {
  const [state, setState] = useState(loadQuickLinks);
  const candidates = [
    { id: "records", label: "Records" },
    { id: "114", label: "Budgets" },
    { id: "140", label: "Statistics" },
    { id: "85", label: "Goals" },
    { id: "118", label: "Planned payments" },
    { id: "3", label: "Accounts" },
    { id: "78", label: "Shopping lists" },
    { id: "72", label: "Loyalty cards" },
    { id: "70", label: "Currency rates" },
  ];

  const toggle = (id: string) => {
    const exists = state.pins.includes(id);
    if (!exists && state.pins.length >= 4) return;
    const next = { ...state, pins: exists ? state.pins.filter((p) => p !== id) : [...state.pins, id] };
    setState(next);
    saveQuickLinks(next);
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p className="ow-muted" style={{ margin: 0 }}>
        Pin up to 4 shortcuts to show on your Home screen ({state.pins.length}/4).
      </p>
      <div className="ow-page-card" style={{ display: "grid", gap: 12 }}>
        <Switch
          label="Suggest recent screens automatically"
          value={state.suggest}
          onChange={(v) => {
            const next = { ...state, suggest: v };
            setState(next);
            saveQuickLinks(next);
          }}
        />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {candidates.map((c) => {
          const active = state.pins.includes(c.id);
          return (
            <button key={c.id} type="button" className="ow-chip" aria-pressed={active} onClick={() => toggle(c.id)}>
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
