"use client";
import { useEffect } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { syncPush } from "@/lib/push/client";
import { DEFAULT_SCROLL_TIMES } from "@/lib/guard";
import { hasNativeGuard, nativeGuard } from "@/lib/guard-native";

/**
 * Keeps this device's reminder settings (and, for guests, due dates) current on the server,
 * so a scroll-time reminder says how many reviews are really waiting. In the Android app it does the
 * same for the native scroll guard. Debounced; no-op when off.
 */
export function PushSync() {
  const { ready, notebooks, profile } = useLinkly();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const apps = profile.distractingApps ?? [];
      syncPush({ times: profile.scrollTimes ?? DEFAULT_SCROLL_TIMES, apps, notebooks }).catch(() => {});
      // Android app: keep the native guard's apps and due dates current while it's on.
      if (hasNativeGuard())
        nativeGuard
          .status()
          .then((s) => (s.enabled ? nativeGuard.configure(true, apps, notebooks) : null))
          .catch(() => {});
    }, 15_000);
    return () => clearTimeout(t);
  }, [ready, notebooks, profile.scrollTimes, profile.distractingApps]);
  return null;
}
