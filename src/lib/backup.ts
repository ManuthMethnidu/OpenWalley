import { receiptStore } from "./receipts";
import { DRAFT_STORE_KEY, PREFERENCE_KEY, PROFILE_KEY, SCREEN_STATE_KEY, SETUP_COMPLETE_KEY, emitLedgerChange, loadPreferences, loadProfile, readLedger, readScreenState } from "./storage";

const enc = new TextEncoder();
const dec = new TextDecoder();

async function deriveKey(password: string, salt: Uint8Array, iterations: number, usage: KeyUsage[]) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usage,
  );
}

export async function exportEncryptedBackup(password: string): Promise<void> {
  if (password.length < 8) throw new Error("Use a passphrase of at least 8 characters.");
  const receipts: Record<string, { type: string; data: string }> = {};
  try {
    const keys = await receiptStore<IDBValidKey[]>("readonly", (s) => s.getAllKeys());
    for (const k of keys) {
      const blob = await receiptStore<Blob>("readonly", (s) => s.get(k));
      if (!blob) continue;
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      buf.forEach((b) => (bin += String.fromCharCode(b)));
      receipts[String(k)] = { type: blob.type || "application/octet-stream", data: btoa(bin) };
    }
  } catch {}
  const payload = JSON.stringify({
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    preferences: loadPreferences(),
    records: readLedger(),
    screens: readScreenState(),
    receipts,
  });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 250000;
  const key = await deriveKey(password, salt, iterations, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(payload)));
  const out = JSON.stringify({ format: "owbak-v1", iterations, salt: btoa(String.fromCharCode(...salt)), iv: btoa(String.fromCharCode(...iv)), data: btoa(String.fromCharCode(...ciphertext)) });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([out], { type: "application/octet-stream" }));
  a.download = `openwalley-backup-${new Date().toISOString().slice(0, 10)}.owbak`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}

export async function decryptBackup(file: File, password: string): Promise<any> {
  try {
    const raw = JSON.parse(await file.text());
    const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const salt = fromB64(raw.salt);
    const iv = fromB64(raw.iv);
    const data = fromB64(raw.data);
    const key = await deriveKey(password, salt, Number(raw.iterations) || 250000, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return JSON.parse(dec.decode(plain));
  } catch {
    throw new Error("Incorrect password or damaged backup file.");
  }
}

export async function restoreBackupPayload(payload: any): Promise<void> {
  if (payload.profile) localStorage.setItem(PROFILE_KEY, JSON.stringify(payload.profile));
  if (payload.preferences) localStorage.setItem(PREFERENCE_KEY, JSON.stringify(payload.preferences));
  if (Array.isArray(payload.records)) localStorage.setItem(DRAFT_STORE_KEY, JSON.stringify(payload.records));
  if (payload.screens) localStorage.setItem(SCREEN_STATE_KEY, JSON.stringify(payload.screens));
  localStorage.setItem(SETUP_COMPLETE_KEY, "1");
  if (payload.receipts && typeof payload.receipts === "object") {
    for (const [k, entry] of Object.entries<any>(payload.receipts)) {
      const bytes = Uint8Array.from(atob(entry.data), (c) => c.charCodeAt(0));
      await receiptStore("readwrite", (s) => s.put(new Blob([bytes], { type: entry.type }), k)).catch(() => {});
    }
  }
  emitLedgerChange();
}
