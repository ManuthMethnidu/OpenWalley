"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { tryNativeBiometricUnlock } from "@/lib/native-plugins";
import { LOCK_KEY, hasWindow, isNativeCapacitor } from "@/lib/storage";

interface DeviceCredential {
  id: string;
  publicKey: string;
}

interface LockConfig {
  salt: string;
  check: string;
  device?: DeviceCredential | null;
}

const randomBytes = (n = 32) => crypto.getRandomValues(new Uint8Array(n));
const encodeB64 = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decodeB64 = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const utf8 = (value: string) => new TextEncoder().encode(value);
const sha256 = (value: BufferSource) => crypto.subtle.digest("SHA-256", value);

async function deriveVerifier(pin: string, saltB64: string): Promise<string> {
  const material = await crypto.subtle.importKey("raw", utf8(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: decodeB64(saltB64), iterations: 600000 },
    material,
    256,
  );
  return encodeB64(bits);
}

function derToRawSignature(buffer: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(buffer);
  const raw = new Uint8Array(64);
  if (bytes[0] !== 48 || bytes[1] !== bytes.length - 2) throw new Error("Invalid signature");
  let i = 2;
  for (const end of [32, 64]) {
    if (bytes[i++] !== 2) throw new Error("Invalid integer tag");
    const length = bytes[i++];
    if (!length || length > 33 || (length === 33 && bytes[i] !== 0)) throw new Error("Invalid integer length");
    const part = bytes.slice(i + Math.max(0, length - 32), i + length);
    raw.set(part, end - part.length);
    i += length;
  }
  if (i !== bytes.length) throw new Error("Trailing signature bytes");
  return raw;
}

async function registerPlatformDevice(): Promise<DeviceCredential> {
  const credential = (await navigator.credentials.create({
    publicKey: {
      rp: { name: "OpenWalley" },
      user: { id: randomBytes(), name: "Local ledger", displayName: "Local ledger" },
      challenge: randomBytes(),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
      timeout: 60000,
    },
  })) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAttestationResponse;
  const publicKey = response.getPublicKey?.();
  if (!publicKey) throw new Error("Public key unavailable");
  return { id: encodeB64(credential.rawId), publicKey: encodeB64(publicKey) };
}

async function verifyPlatformDevice(device: DeviceCredential): Promise<boolean> {
  const challenge = randomBytes();
  const rpId = location.hostname;
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId,
      allowCredentials: [{ type: "public-key", id: decodeB64(device.id) }],
      userVerification: "required",
      timeout: 60000,
    },
  })) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAssertionResponse;
  const client = JSON.parse(new TextDecoder().decode(response.clientDataJSON));
  const auth = new Uint8Array(response.authenticatorData);
  const expected = encodeB64(challenge).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  if (
    encodeB64(credential.rawId) !== device.id ||
    client.type !== "webauthn.get" ||
    client.origin !== location.origin ||
    client.crossOrigin ||
    client.challenge !== expected ||
    auth.length < 37 ||
    (auth[32] & 5) !== 5 ||
    encodeB64(auth.slice(0, 32)) !== encodeB64(await sha256(utf8(rpId)))
  ) {
    return false;
  }
  const publicKey = await crypto.subtle.importKey(
    "spki",
    decodeB64(device.publicKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const clientHash = new Uint8Array(await sha256(response.clientDataJSON));
  const signed = new Uint8Array(auth.length + clientHash.length);
  signed.set(auth, 0);
  signed.set(clientHash, auth.length);
  return crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    derToRawSignature(response.signature) as BufferSource,
    signed,
  );
}

export function readLockConfig(): LockConfig | null {
  if (!hasWindow()) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(LOCK_KEY) || "null");
    if (raw && typeof raw.salt === "string" && typeof raw.check === "string") return raw;
  } catch {}
  return null;
}

const SESSION_UNLOCK_KEY = "ow-screen-lock-v1-unlocked";

export function LockGate() {
  const [locked, setLocked] = useState(false);
  const [config, setConfig] = useState<LockConfig | null>(null);
  const [pin, setPin] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(0);
  const [retryAfter, setRetryAfter] = useState(0);

  const lockNow = useCallback(() => {
    const cfg = readLockConfig();
    if (!cfg) {
      setLocked(false);
      setConfig(null);
      return;
    }
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    setConfig(cfg);
    setPin("");
    setStatus("");
    setLocked(true);
  }, []);

  useEffect(() => {
    const cfg = readLockConfig();
    if (cfg && sessionStorage.getItem(SESSION_UNLOCK_KEY) !== "1") {
      setConfig(cfg);
      setLocked(true);
    }

    let hiddenAt = 0;
    const onVisibility = () => {
      const current = readLockConfig();
      if (!current) return;
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= 60000) {
        lockNow();
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCK_KEY || e.key === null) lockNow();
    };
    const onManualLock = () => lockNow();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    window.addEventListener("ow-lock-now", onManualLock);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("ow-lock-now", onManualLock);
    };
  }, [lockNow]);

  if (!locked || !config) return null;

  const unlock = () => {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
    setLocked(false);
    setPin("");
    setStatus("");
    setFailed(0);
    setRetryAfter(0);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (Date.now() < retryAfter) {
      setStatus("Too many attempts. Wait a moment and try again.");
      return;
    }
    setBusy(true);
    try {
      const ok = (await deriveVerifier(pin, config.salt)) === config.check;
      if (!ok) {
        const nextFailed = failed + 1;
        setFailed(nextFailed);
        if (nextFailed >= 5) setRetryAfter(Date.now() + 30000);
        setStatus("Verification failed. Try again.");
        setPin("");
        return;
      }
      unlock();
    } catch {
      setStatus("Could not complete verification. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleDevice = async () => {
    if (busy || !config.device) return;
    setBusy(true);
    try {
      const ok = await verifyPlatformDevice(config.device);
      if (ok) unlock();
      else setStatus("Verification failed. Try again or use your PIN.");
    } catch {
      setStatus("Could not complete verification. Try again or use your PIN.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="ow-dialog-backdrop"
      style={{ zIndex: 100, background: "var(--page)", backdropFilter: "none" }}
      role="dialog"
      aria-modal="true"
      aria-label="Unlock OpenWalley"
    >
      <motion.form
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        onSubmit={handlePinSubmit}
        className="ow-page-card"
        style={{ width: "min(360px, 100%)", display: "grid", gap: 14, padding: 24 }}
      >
        <h2 style={{ margin: 0, font: "650 24px/1.15 var(--heading)" }}>OpenWalley is locked</h2>
        <label className="ow-field">
          <span>PIN (6–12 digits)</span>
          <input
            className="ow-input"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{6,12}"
            maxLength={12}
            autoComplete="off"
            required
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </label>
        <button type="submit" className="ow-btn ow-btn-primary" disabled={busy}>
          Unlock
        </button>
        {config.device && (
          <button type="button" className="ow-btn ow-btn-secondary" disabled={busy} onClick={handleDevice}>
            Use device unlock
          </button>
        )}
        {isNativeCapacitor() && (
          <button
            type="button"
            className="ow-btn ow-btn-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await tryNativeBiometricUnlock();
                if (res.verified) unlock();
                else if (!res.available) setStatus("Biometric unlock is unavailable on this device. Use your PIN.");
                else setStatus("Biometric check did not succeed. Use your PIN.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Use biometrics (Face ID / Fingerprint)
          </button>
        )}
        {status && (
          <p role="status" className="ow-muted" style={{ margin: 0, fontSize: 14 }}>
            {status}
          </p>
        )}
      </motion.form>
    </div>
  );
}

export function PrivacyLockSettings({ onChange }: { onChange?: () => void }) {
  const [config, setConfig] = useState<LockConfig | null>(null);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [deviceAvailable, setDeviceAvailable] = useState(false);
  const [subtleOk, setSubtleOk] = useState(true);

  useEffect(() => {
    setConfig(readLockConfig());
    setSubtleOk(Boolean(hasWindow() && window.crypto?.subtle));
    if (hasWindow() && window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then((ok) => setDeviceAvailable(Boolean(ok)))
        .catch(() => setDeviceAvailable(false));
    }
  }, []);

  const persistConfig = (next: LockConfig | null) => {
    if (next) {
      localStorage.setItem(LOCK_KEY, JSON.stringify(next));
      sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
    } else {
      localStorage.removeItem(LOCK_KEY);
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    }
    setConfig(next);
    setPin("");
    setConfirmPin("");
    onChange?.();
  };

  if (!subtleOk) {
    return (
      <p className="ow-muted" style={{ margin: 0 }}>
        Open the app over HTTPS or localhost to use screen lock.
      </p>
    );
  }

  if (!config) {
    return (
      <form
        style={{ display: "grid", gap: 14 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (!/^[0-9]{6,12}$/.test(pin)) {
            setStatus("Enter a 6 to 12 digit PIN.");
            return;
          }
          if (pin !== confirmPin) {
            setStatus("PINs do not match.");
            return;
          }
          setBusy(true);
          try {
            const salt = encodeB64(randomBytes());
            const check = await deriveVerifier(pin, salt);
            persistConfig({ salt, check });
            setStatus("Screen lock enabled.");
          } catch {
            setStatus("Could not enable screen lock.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          Screen lock hides this browser’s ledger on opening and after a minute in the background. It does not encrypt stored data. Keep your PIN safe — there is no PIN recovery.
        </p>
        <label className="ow-field">
          <span>PIN (6–12 digits)</span>
          <input className="ow-input" type="password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} required value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        <label className="ow-field">
          <span>Confirm PIN</span>
          <input className="ow-input" type="password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} required value={confirmPin} onChange={(e) => setConfirmPin(e.target.value)} />
        </label>
        <button type="submit" className="ow-btn ow-btn-primary" disabled={busy}>
          Enable screen lock
        </button>
        {status && <p role="status" className="ow-muted" style={{ margin: 0 }}>{status}</p>}
      </form>
    );
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
        Screen lock is active. OpenWalley locks on reload and after one minute in the background.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" className="ow-btn ow-btn-primary" onClick={() => window.dispatchEvent(new Event("ow-lock-now"))}>
          Lock now
        </button>
        <button
          type="button"
          className="ow-btn ow-btn-secondary"
          disabled={busy || (!config.device && !deviceAvailable)}
          onClick={async () => {
            setBusy(true);
            try {
              const device = config.device ? null : await registerPlatformDevice();
              persistConfig({ ...config, device });
              setStatus(device ? "Device unlock enabled." : "Device unlock removed.");
            } catch {
              setStatus("Device setup did not finish. PIN unlock is still available.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {config.device ? "Remove device unlock" : "Enable device unlock"}
        </button>
      </div>
      {!config.device && !deviceAvailable && (
        <p className="ow-muted" style={{ margin: 0, fontSize: 13 }}>
          Device unlock is unavailable in this browser. Use your PIN.
        </p>
      )}
      <form
        className="ow-page-card"
        style={{ display: "grid", gap: 12 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            if ((await deriveVerifier(pin, config.salt)) !== config.check) {
              setStatus("Incorrect PIN.");
              return;
            }
            persistConfig(null);
            setStatus("Screen lock turned off.");
          } catch {
            setStatus("Could not verify PIN.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <strong style={{ fontSize: 15 }}>Turn off screen lock</strong>
        <label className="ow-field">
          <span>Current PIN</span>
          <input className="ow-input" type="password" inputMode="numeric" pattern="[0-9]{6,12}" maxLength={12} required value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        <button type="submit" className="ow-btn ow-btn-secondary" disabled={busy}>
          Turn off lock
        </button>
      </form>
      {status && <p role="status" className="ow-muted" style={{ margin: 0 }}>{status}</p>}
    </div>
  );
}
