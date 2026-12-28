"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Switch } from "@astryxdesign/core/Switch";
import { AppFooter, AppHeader } from "@/components/AppHeader";
import { useAppState } from "@/components/AppProviders";
import { HOSTED_ORIGIN, hostedApi } from "@/lib/hosted-api";
import {
  formatBalance,
  formatMoney,
  isNativeCapacitor,
  isSyncAvailable,
  loadProfile,
  PROFILE_PENDING_KEY,
  SEEN_LAUNCH_HANDOFF_KEY,
  SIGNED_OUT_KEY,
  SYNC_BASE_KEY,
  SYNC_EMAIL_KEY,
  SYNC_PREF_BASE_KEY,
  USAGE_CONSENT_KEY,
} from "@/lib/storage";
import { clearSyncChoices, runLedgerSync, setSyncChoice } from "@/lib/sync";
import type { SyncConflict } from "@/lib/types";

export default function SyncPage() {
  const router = useRouter();
  const { usageConsent, setUsageConsent, preferences, refresh } = useAppState();
  const [signedIn, setSignedIn] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [conflictUnit, setConflictUnit] = useState("LKR");
  const [returnDeepLink, setReturnDeepLink] = useState("");
  const [googleReady, setGoogleReady] = useState(false);

  const busyRef = useRef(false);
  const initRanRef = useRef(false);
  const lastHandoffRef = useRef("");
  const pendingHandoffRef = useRef("");
  const setupFlowRef = useRef(false);
  const nativeFlowRef = useRef(false);
  const redirectAfterAuthRef = useRef(false);

  const syncNow = useCallback(async () => {
    if (busyRef.current) return;
    const email = localStorage.getItem(SYNC_EMAIL_KEY);
    if (localStorage.getItem(SIGNED_OUT_KEY) || !email) {
      setSignedIn(false);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setMessage("Syncing…");
    setConflicts([]);
    try {
      const result = await runLedgerSync();
      if (!result) {
        setMessage("");
        return;
      }
      setSignedIn(true);
      setAccountEmail(email);
      setConflictUnit(result.currency || preferences.currency);
      if (result.conflicts.length) {
        setConflicts(result.conflicts);
        setMessage("Choose which edit to keep.");
        return;
      }
      if (redirectAfterAuthRef.current) {
        if (loadProfile()) localStorage.removeItem(PROFILE_PENDING_KEY);
        router.replace(loadProfile() ? "/home" : "/?setup=profile");
        return;
      }
      const conv = result.convertedFrom ? ` (converted ${result.convertedFrom} to ${result.currency || preferences.currency})` : "";
      setMessage(`Synced ${result.count} records${conv}.`);
      refresh();
    } catch (err: any) {
      if (err?.status === 401) setSignedIn(false);
      setMessage(err?.message || "Sync unavailable.");
    } finally {
      busyRef.current = false;
      setBusy(false);
      if (pendingHandoffRef.current) {
        const next = pendingHandoffRef.current;
        pendingHandoffRef.current = "";
        void completeNative(next);
      }
    }
  }, [preferences.currency, refresh, router]);

  const completeNative = useCallback(
    async (handoff: string) => {
      if (!handoff || handoff === lastHandoffRef.current) return;
      if (busyRef.current) {
        pendingHandoffRef.current = handoff;
        return;
      }
      lastHandoffRef.current = handoff;
      busyRef.current = true;
      setBusy(true);
      setMessage("Completing Google sign-in…");
      let ok = false;
      try {
        const result = await hostedApi<{ email: string }>("native-claim", {
          handoff,
          expectedEmail: localStorage.getItem(SYNC_EMAIL_KEY),
          usage: localStorage.getItem(USAGE_CONSENT_KEY) === "yes",
        });
        if (!loadProfile()) {
          localStorage.setItem(PROFILE_PENDING_KEY, "1");
          redirectAfterAuthRef.current = true;
        }
        localStorage.removeItem(SIGNED_OUT_KEY);
        localStorage.setItem(SYNC_EMAIL_KEY, result.email);
        setAccountEmail(result.email);
        setSignedIn(true);
        ok = true;
      } catch (err: any) {
        setMessage(err?.message || "Google sign-in failed.");
        lastHandoffRef.current = "";
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
      if (ok) await syncNow();
      else if (pendingHandoffRef.current) {
        const next = pendingHandoffRef.current;
        pendingHandoffRef.current = "";
        void completeNative(next);
      }
    },
    [syncNow],
  );

  const startGoogle = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage("Opening Google sign-in…");
    if (isNativeCapacitor()) {
      const qs = new URLSearchParams({ native: "1" });
      if (setupFlowRef.current) qs.set("setup", "1");
      const target = `${HOSTED_ORIGIN}/sync.html?${qs.toString()}`;
      try {
        const plugin = (window as any).Capacitor?.Plugins?.NativeAuth;
        if (plugin?.open) await plugin.open({ url: target });
        else window.open(target, "_blank", "noopener");
        setMessage("Finish signing in with Google in your browser, then return to OpenWalley.");
      } catch (err: any) {
        setMessage(err?.message || "Could not open your browser for sign-in.");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
      return;
    }
    try {
      const { url } = await hostedApi<{ url: string }>("google-start", {
        setup: setupFlowRef.current,
        native: nativeFlowRef.current,
        usage: localStorage.getItem(USAGE_CONSENT_KEY) === "yes",
      });
      location.assign(url);
    } catch (err: any) {
      setMessage(err?.message || "Google sign-in unavailable.");
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initRanRef.current) return;
    initRanRef.current = true;
    const params = new URLSearchParams(location.search);
    const setup = params.get("setup") === "1";
    const native = params.get("native") === "1";
    const verifier = params.get("neon_auth_session_verifier");
    const handoff = params.get("handoff");
    const oauthErr = params.get("error");
    setupFlowRef.current = setup;
    nativeFlowRef.current = native;
    redirectAfterAuthRef.current = setup;

    if (verifier || handoff || oauthErr) {
      const keep = new URLSearchParams();
      if (setup) keep.set("setup", "1");
      if (native) keep.set("native", "1");
      history.replaceState(history.state, "", location.pathname + (keep.size ? `?${keep.toString()}` : ""));
    }

    setAccountEmail(localStorage.getItem(SYNC_EMAIL_KEY) || "");

    const handleDeepLink = (rawUrl?: string, fromLaunch?: boolean) => {
      if (!rawUrl) return;
      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol === "io.github.manuthmethnidu.openwalley.preview:" && parsed.host === "auth") {
          const token = parsed.searchParams.get("handoff");
          if (!token || token.length > 4096) return;
          if (fromLaunch && sessionStorage.getItem(SEEN_LAUNCH_HANDOFF_KEY) === token) return;
          sessionStorage.setItem(SEEN_LAUNCH_HANDOFF_KEY, token);
          void completeNative(token);
        }
      } catch {}
    };

    if (isNativeCapacitor()) {
      setGoogleReady(true);
      const appPlugin = (window as any).Capacitor?.Plugins?.App;
      appPlugin?.addListener?.("appUrlOpen", ({ url }: { url?: string }) => handleDeepLink(url, false));
      appPlugin?.getLaunchUrl?.().then((res: { url?: string } | null) => handleDeepLink(res?.url, true));
    } else if (isSyncAvailable()) {
      hostedApi<{ googleOAuth?: boolean }>("auth-options")
        .then((res) => {
          if (res.googleOAuth) {
            setGoogleReady(true);
            if (native && !verifier && !oauthErr) void startGoogle();
          }
        })
        .catch(() => setMessage("Google sign-in is unavailable. Try again when connected."));
    } else {
      setMessage("Continue locally to use OpenWalley on this device.");
    }

    if (oauthErr) {
      const oauthMessages: Record<string, string> = {
        access_denied: "Google sign-in was cancelled. Try again when ready.",
        account_not_linked: "Could not link Google to an existing account with that email. Try again or contact support.",
        unable_to_link_account: "Could not link Google sign-in right now. Try again shortly.",
        invalid_callback: "Sign-in session expired before returning from Google. Try again.",
      };
      setMessage(
        oauthMessages[oauthErr] ||
          `Google sign-in could not be completed (${oauthErr.replaceAll("_", " ")}). Try again.`,
      );
    } else if (verifier) {
      (async () => {
        busyRef.current = true;
        setBusy(true);
        setMessage("Signing in with Google…");
        let ok = false;
        try {
          const result = await hostedApi<{ email: string; handoff?: string }>("google", {
            verifier,
            native,
            expectedEmail: native ? undefined : localStorage.getItem(SYNC_EMAIL_KEY),
            usage: localStorage.getItem(USAGE_CONSENT_KEY) === "yes",
          });
          if (native && result.handoff) {
            const deepLink = `io.github.manuthmethnidu.openwalley.preview://auth?handoff=${encodeURIComponent(result.handoff)}`;
            setReturnDeepLink(deepLink);
            setMessage(`Signed in as ${result.email}. Returning to OpenWalley…`);
            busyRef.current = false;
            setBusy(false);
            location.assign(deepLink);
            return;
          }
          if (!loadProfile()) {
            localStorage.setItem(PROFILE_PENDING_KEY, "1");
            redirectAfterAuthRef.current = true;
          }
          localStorage.removeItem(SIGNED_OUT_KEY);
          localStorage.setItem(SYNC_EMAIL_KEY, result.email);
          setAccountEmail(result.email);
          setSignedIn(true);
          ok = true;
        } catch (err: any) {
          setMessage(err?.message || "Google sign-in failed.");
        } finally {
          busyRef.current = false;
          setBusy(false);
        }
        if (ok) await syncNow();
      })();
    } else if (handoff) {
      sessionStorage.setItem(SEEN_LAUNCH_HANDOFF_KEY, handoff);
      void completeNative(handoff);
    } else if (!native && localStorage.getItem(SYNC_EMAIL_KEY) && !localStorage.getItem(SIGNED_OUT_KEY)) {
      void syncNow();
    }
  }, [completeNative, startGoogle, syncNow]);

  const logout = async () => {
    if (busyRef.current) return;
    try {
      await hostedApi("logout", {});
    } catch {}
    localStorage.setItem(SIGNED_OUT_KEY, "1");
    setSignedIn(false);
    clearSyncChoices();
    setConflicts([]);
    setMessage("Signed out. Your ledger remains on this device.");
  };

  const deleteHosted = async () => {
    if (busyRef.current || !confirm("Permanently delete your hosted ledger and sign out every device? Your local records stay on this device.")) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await hostedApi("delete-account", { email: accountEmail });
      localStorage.removeItem(SYNC_PREF_BASE_KEY);
      localStorage.removeItem(SYNC_EMAIL_KEY);
      localStorage.removeItem(SYNC_BASE_KEY);
      localStorage.removeItem(SIGNED_OUT_KEY);
      localStorage.removeItem(PROFILE_PENDING_KEY);
      setSignedIn(false);
      setAccountEmail("");
      clearSyncChoices();
      setConflicts([]);
      setMessage("Hosted account deleted.");
    } catch (err: any) {
      setMessage(err?.message || "Could not delete hosted account.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <AppHeader />
      <main className="ow-main ow-main-narrow" style={{ display: "grid", gap: 18 }}>
        <h1 style={{ margin: 0, font: "650 32px/1.1 var(--heading)" }}>Account &amp; sync</h1>
        <p className="ow-muted ow-pretty" style={{ margin: 0, lineHeight: 1.55 }}>
          The first 5,000 accounts can sync records, currency, and account names in real time. Receipts and plans stay on this device. Local use is unlimited.
        </p>

        {!signedIn ? (
          <section className="ow-page-card" style={{ display: "grid", gap: 14 }}>
            <Switch
              label="Allow anonymous usage counts (optional)"
              value={usageConsent}
              onChange={(checked) => setUsageConsent(checked)}
            />
            {returnDeepLink ? (
              <a href={returnDeepLink} className="ow-btn ow-btn-primary">
                Return to OpenWalley
              </a>
            ) : (
              <button type="button" className="ow-btn ow-btn-primary" disabled={busy || !googleReady} onClick={startGoogle}>
                Continue with Google
              </button>
            )}
            <Link href="/?setup=profile" style={{ color: "var(--quiet)", minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              Continue locally
            </Link>
          </section>
        ) : (
          <section style={{ display: "grid", gap: 14 }}>
            <div className="ow-surface-card" style={{ display: "grid", gap: 4 }}>
              <span className="ow-muted" style={{ fontSize: 13 }}>Signed in account</span>
              <strong style={{ fontSize: 16, overflowWrap: "anywhere" }}>{accountEmail}</strong>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button type="button" className="ow-btn ow-btn-primary" disabled={busy} onClick={syncNow}>
                Sync now
              </button>
              <button type="button" className="ow-btn ow-btn-secondary" disabled={busy} onClick={logout}>
                Sign out on this device
              </button>
            </div>
            <div className="ow-danger-divider" style={{ justifyContent: "flex-start" }}>
              <button type="button" className="ow-btn ow-btn-danger-link" disabled={busy} onClick={deleteHosted}>
                Delete hosted account
              </button>
            </div>
          </section>
        )}

        {conflicts.map((conflict) => (
          <section key={conflict.id} className="ow-surface-card" style={{ display: "grid", gap: 8 }}>
            <strong style={{ fontSize: 14 }}>Conflicting edit</strong>
            {([
              ["This device", conflict.local],
              ["Other device", conflict.remote],
            ] as const).map(([label, value]) => (
              <button
                key={label}
                type="button"
                className="ow-btn ow-btn-secondary"
                style={{ justifyContent: "space-between" }}
                onClick={() => {
                  setSyncChoice(conflict, value);
                  void syncNow();
                }}
              >
                <span>{label}{value ? ` · ${value.title}` : ""}</span>
                <strong>{value ? formatBalance(value.cents, conflictUnit) : "Deleted"}</strong>
              </button>
            ))}
          </section>
        ))}

        {message && (
          <p role="status" className="ow-muted" style={{ margin: 0, lineHeight: 1.5 }}>
            {message}
          </p>
        )}
      </main>
      <AppFooter showSync={false} />
    </>
  );
}
