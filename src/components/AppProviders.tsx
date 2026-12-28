"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "../../astryx-themes";
import { LockGate } from "./LockGate";
import { closeTopOverlay } from "@/lib/overlay-stack";
import {
  HIDE_AMOUNTS_KEY,
  SEEN_LAUNCH_HANDOFF_KEY,
  SOUND_KEY,
  THEME_KEY,
  USAGE_CONSENT_KEY,
  hasWindow,
  isNativeCapacitor,
  loadInsightsIfConsented,
  loadPreferences,
  loadProfile,
  readLedger,
  readScreenState,
} from "@/lib/storage";
import type { DeviceProfile, LedgerPreferences, LedgerRecord, ScreenState } from "@/lib/types";

interface AppStateContextValue {
  ready: boolean;
  dark: boolean;
  themePref: "light" | "dark" | "system";
  setThemePref: (next: "light" | "dark" | "system") => void;
  toggleTheme: () => void;
  cacheCount: number | null;
  masked: boolean;
  setMasked: (next: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (next: boolean) => void;
  usageConsent: boolean;
  setUsageConsent: (next: boolean) => void;
  records: LedgerRecord[];
  preferences: LedgerPreferences;
  profile: DeviceProfile | null;
  screenState: ScreenState;
  refresh: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppProviders");
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [themePref, setThemePrefState] = useState<"light" | "dark" | "system">("system");
  const [systemDark, setSystemDark] = useState(false);
  const [masked, setMaskedState] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(false);
  const [usageConsent, setUsageConsentState] = useState(false);
  const [records, setRecords] = useState<LedgerRecord[]>([]);
  const [preferences, setPreferences] = useState<LedgerPreferences>({ currency: "LKR", accounts: ["Cash"] });
  const [profile, setProfile] = useState<DeviceProfile | null>(null);
  const [screenState, setScreenState] = useState<ScreenState>({ forms: {}, collections: {}, items: {} });
  const [cacheCount, setCacheCount] = useState<number | null>(null);

  const refresh = useCallback(() => {
    if (!hasWindow()) return;
    setRecords(readLedger());
    setPreferences(loadPreferences());
    setProfile(loadProfile());
    setScreenState(readScreenState());
    setMaskedState(localStorage.getItem(HIDE_AMOUNTS_KEY) === "true");
    setUsageConsentState(localStorage.getItem(USAGE_CONSENT_KEY) === "yes");
    try {
      const snd = JSON.parse(localStorage.getItem(SOUND_KEY) || "{}");
      setSoundEnabledState(snd.sound === true);
    } catch {}
    const storedTheme = localStorage.getItem(THEME_KEY);
    if (storedTheme === "light" || storedTheme === "dark") setThemePrefState(storedTheme);
    else setThemePrefState("system");
  }, []);

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onMq);
    refresh();
    setReady(true);
    loadInsightsIfConsented();

    const onChange = () => refresh();
    window.addEventListener("ledgerchange", onChange);
    window.addEventListener("storage", onChange);

    // Service Worker registration + Persistent Storage request on web (skipped inside Capacitor native).
    if (!isNativeCapacitor() && window.isSecureContext && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
      navigator.storage?.persisted?.().then((already) => {
        if (!already) navigator.storage?.persist?.().catch(() => {});
      }).catch(() => {});
      if ("caches" in window) {
        caches.keys().then(async (keys) => {
          const shell = keys.find((k) => k.startsWith("openwalley-shell-"));
          if (!shell) return;
          const c = await caches.open(shell);
          const entries = await c.keys();
          if (entries.length) setCacheCount(entries.length);
        }).catch(() => {});
      }
    }

    // Native Capacitor cold-launch / warm deep-link OAuth handoff router.
    if (isNativeCapacitor() && !location.pathname.endsWith("/sync") && !location.pathname.endsWith("/sync.html")) {
      const forward = (rawUrl?: string, fromLaunch?: boolean) => {
        if (!rawUrl) return;
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol === "io.github.manuthmethnidu.openwalley.preview:" && parsed.host === "auth") {
            const handoff = parsed.searchParams.get("handoff");
            if (!handoff || handoff.length > 4096) return;
            if (fromLaunch && sessionStorage.getItem(SEEN_LAUNCH_HANDOFF_KEY) === handoff) return;
            sessionStorage.setItem(SEEN_LAUNCH_HANDOFF_KEY, handoff);
            location.replace(`/sync.html?handoff=${encodeURIComponent(handoff)}`);
          }
        } catch {}
      };
      try {
        const appPlugin = (window as any).Capacitor?.Plugins?.App;
        appPlugin?.addListener?.("appUrlOpen", ({ url }: { url?: string }) => forward(url, false));
        appPlugin?.getLaunchUrl?.().then((res: { url?: string } | null) => forward(res?.url, true));
      } catch {}
    }

    // Native Capacitor Android hardware/gesture Back handler:
    // 1) Close topmost open popup/modal/menu first.
    // 2) Step back inside /screens hash routes logically.
    // 3) Exit cleanly from /home or / instead of bouncing back to onboarding/landing.
    let removeBack: (() => void) | undefined;
    if (isNativeCapacitor()) {
      const handleBack = () => {
        if (closeTopOverlay()) return;
        const p = location.pathname;
        if (p === "/screens" || p === "/screens.html") {
          const raw = location.hash.replace(/^#/, "");
          if (!raw || raw === "menu") {
            location.replace("/home.html");
            return;
          }
          const num = Number(raw);
          const settingsChildren = [2, 56, 57, 58, 59, 60, 61, 167, 193, 194];
          if (raw === "quick-links" || settingsChildren.includes(num) || (num >= 5 && num <= 28) || (num >= 39 && num <= 55)) {
            location.hash = "1";
          } else if (num === 171) {
            location.hash = "3";
          } else {
            location.hash = "menu";
          }
          window.dispatchEvent(new Event("hashchange"));
          return;
        }
        if (p === "/sync" || p === "/sync.html" || p === "/cookies" || p === "/cookies.html" || p === "/system" || p === "/system.html") {
          location.replace("/home.html");
          return;
        }
        const appPlugin = (window as any).Capacitor?.Plugins?.App;
        appPlugin?.exitApp?.();
      };
      const registerBack = async () => {
        try {
          let appPlugin = (window as any).Capacitor?.Plugins?.App;
          if (!appPlugin) {
            const mod = await import("@capacitor/app").catch(() => null);
            appPlugin = mod?.App;
          }
          const listener = await appPlugin?.addListener?.("backButton", handleBack);
          removeBack = () => listener?.remove?.();
        } catch {}
      };
      void registerBack();
    }

    return () => {
      mq.removeEventListener("change", onMq);
      window.removeEventListener("ledgerchange", onChange);
      window.removeEventListener("storage", onChange);
      removeBack?.();
    };
  }, [refresh]);

  const dark = themePref === "system" ? systemDark : themePref === "dark";

  useEffect(() => {
    if (!hasWindow()) return;
    if (themePref === "light" || themePref === "dark") {
      document.documentElement.dataset.theme = themePref;
    } else {
      delete document.documentElement.dataset.theme;
    }
    document.documentElement.dataset.fill = dark ? "dark" : "light";
  }, [themePref, dark]);

  const setThemePref = useCallback((next: "light" | "dark" | "system") => {
    if (hasWindow()) {
      document.documentElement.classList.add("ow-theme-switching");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => document.documentElement.classList.remove("ow-theme-switching"));
      });
    }
    setThemePrefState(next);
    if (!hasWindow()) return;
    if (next === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePref(dark ? "light" : "dark");
  }, [dark, setThemePref]);

  const setMasked = useCallback((next: boolean) => {
    setMaskedState(next);
    if (hasWindow()) localStorage.setItem(HIDE_AMOUNTS_KEY, String(next));
  }, []);

  const setSoundEnabled = useCallback((next: boolean) => {
    setSoundEnabledState(next);
    if (hasWindow()) localStorage.setItem(SOUND_KEY, JSON.stringify({ sound: next }));
  }, []);

  const setUsageConsent = useCallback((next: boolean) => {
    setUsageConsentState(next);
    if (hasWindow()) {
      localStorage.setItem(USAGE_CONSENT_KEY, next ? "yes" : "no");
      if (next) loadInsightsIfConsented();
    }
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        ready,
        dark,
        themePref,
        setThemePref,
        toggleTheme,
        cacheCount,
        masked,
        setMasked,
        soundEnabled,
        setSoundEnabled,
        usageConsent,
        setUsageConsent,
        records,
        preferences,
        profile,
        screenState,
        refresh,
      }}
    >
      <Theme theme={themes[defaultThemeSlug]} mode={themePref === "system" ? "system" : themePref}>
        <MotionConfig reducedMotion="user">
          <LockGate />
          {children}
        </MotionConfig>
      </Theme>
    </AppStateContext.Provider>
  );
}
