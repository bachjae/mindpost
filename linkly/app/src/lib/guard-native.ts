"use client";
// The Android app's native scroll guard (mobile/android: GuardPlugin + ScrollGuardService), reached
// through the Capacitor bridge the app injects into this site. Null in a normal browser.
import type { Notebook, Profile } from "./types";
import { nativeEarn } from "./earn";
import { dueSnapshot } from "./push/client";

export interface NativeGuardState {
  usageAccess: boolean;
  overlay: boolean;
  notifications: boolean;
  enabled: boolean;
  watching: string[];
  missing?: string[];
  /** Earned scroll time: the day the phone is counting, and time spent in the watched apps that day. */
  earnDay?: string;
  spentMs?: number;
}

interface Bridge {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  nativePromise?: (plugin: string, method: string, options?: unknown) => Promise<unknown>;
}

function bridge(): Bridge | null {
  if (typeof window === "undefined") return null;
  const cap = (window as { Capacitor?: Bridge }).Capacitor;
  return cap?.isNativePlatform?.() && cap.isPluginAvailable?.("ScrollGuard") && cap.nativePromise ? cap : null;
}

/** True inside an Android app build that has the native scroll guard. */
export function hasNativeGuard(): boolean {
  return bridge() !== null;
}

function call<T>(method: string, options?: unknown): Promise<T> {
  const b = bridge();
  if (!b) return Promise.reject(new Error("The scroll guard needs the Linkly Android app."));
  return b.nativePromise!("ScrollGuard", method, options) as Promise<T>;
}

export const nativeGuard = {
  status: () => call<NativeGuardState>("status"),
  openUsageAccess: () => call<void>("openUsageAccess"),
  openOverlay: () => call<void>("openOverlay"),
  requestNotifications: () => call<NativeGuardState>("requestNotifications"),
  /** Send Linkly to the back (the app the student opened shows again). */
  back: () => call<void>("back"),
  configure: (enabled: boolean, apps: string[], notebooks: Notebook[], profile?: Profile) => {
    const { due, fresh } = dueSnapshot(notebooks);
    const ms = due.map((d) => Date.parse(d)).filter((n) => Number.isFinite(n));
    // Earned scroll time: whether today's reviews are done and how many minutes are banked.
    const earn = profile ? nativeEarn(profile, notebooks) : undefined;
    return call<NativeGuardState>("configure", { enabled, apps, due: ms, fresh, earn });
  },
};
