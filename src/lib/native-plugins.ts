import { isNativeCapacitor, localIsoDate } from "./storage";
import type { CollectionItem } from "./types";

/* Safe web-first wrappers for optional free Capacitor native plugins.
   When running inside a browser or before plugins are installed on Android/iOS,
   every helper degrades cleanly with zero runtime errors. */

// Return wrapped in a plain object so JS async/await never probes `.then()` on a Capacitor Proxy.
async function getPlugin<T = any>(name: string, loader: () => Promise<any>): Promise<{ instance: T | null }> {
  if (!isNativeCapacitor()) return { instance: null };
  const globalPlugin = (window as any).Capacitor?.Plugins?.[name] as T | undefined;
  if (globalPlugin) return { instance: globalPlugin };
  try {
    const mod = await loader();
    return { instance: (mod?.[name] as T) || null };
  } catch {
    return { instance: null };
  }
}

/* 1. Local Notifications (@capacitor/local-notifications) */
export async function syncLocalPaymentReminders(payments: CollectionItem[]): Promise<number> {
  const { instance: ln } = await getPlugin("LocalNotifications", () => import("@capacitor/local-notifications"));
  if (!ln?.schedule) return 0;
  try {
    const perm = await ln.requestPermissions?.();
    if (perm && perm.display !== "granted") return 0;
    const today = localIsoDate();
    const notifications = payments
      .map((p, idx) => {
        const start = p.fields?.["Start date"];
        if (!start || p.fields?.["Notify me"] === false || start < today) return null;
        return {
          id: 1000 + idx,
          title: `OpenWalley · ${p.title}`,
          body: `Planned payment of ${p.fields?.Amount || ""} ${p.fields?.Currency || ""} due ${start}`,
          schedule: { at: new Date(`${start}T09:00:00`) },
        };
      })
      .filter(Boolean);
    if (notifications.length) await ln.schedule({ notifications });
    return notifications.length;
  } catch {
    return 0;
  }
}

/* 2. Native Biometric Unlock (@capgo/capacitor-native-biometric) */
export async function tryNativeBiometricUnlock(): Promise<{ available: boolean; verified: boolean }> {
  const { instance: bio } = await getPlugin("NativeBiometric", () => import("@capgo/capacitor-native-biometric"));
  if (!bio?.isAvailable || !bio?.verifyIdentity) return { available: false, verified: false };
  try {
    const info = await bio.isAvailable();
    if (!info?.isAvailable) return { available: false, verified: false };
    await bio.verifyIdentity({
      reason: "Unlock your OpenWalley ledger",
      title: "OpenWalley",
    });
    return { available: true, verified: true };
  } catch {
    return { available: true, verified: false };
  }
}

/* 3. Widget Snapshot Bridge (@capacitor/preferences for Android AppWidget / iOS WidgetKit) */
export async function writeWidgetSnapshot(data: {
  totalBalanceCents: number;
  dailySafeCents: number;
  currency: string;
  updatedAt: string;
}): Promise<boolean> {
  const { instance: prefs } = await getPlugin("Preferences", () => import("@capacitor/preferences"));
  if (!prefs?.set) return false;
  try {
    await prefs.set({ key: "openwalley_widget_v1", value: JSON.stringify(data) });
    return true;
  } catch {
    return false;
  }
}

/* 4. Self-hosted ntfy.sh Bill Ping (100% optional, opt-in per user topic) */
export const NTFY_TOPIC_KEY = "ow-ntfy-topic-v1";

export async function sendNtfyPing(topicUrl: string, title: string, message: string): Promise<boolean> {
  const clean = topicUrl.trim();
  if (!clean || !/^https:\/\/[a-z0-9.-]+\/[A-Za-z0-9._-]+$/i.test(clean)) return false;
  try {
    const res = await fetch(clean, {
      method: "POST",
      headers: { Title: title },
      body: message,
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
