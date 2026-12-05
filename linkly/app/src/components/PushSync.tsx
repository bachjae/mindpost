"use client";
import { useEffect, useRef } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { syncPush } from "@/lib/push/client";
import { DEFAULT_SCROLL_TIMES } from "@/lib/guard";
import { hasNativeGuard, nativeGuard } from "@/lib/guard-native";
import { mergeSpent, nativeEarn } from "@/lib/earn";

/**
 * Keeps this device's reminder settings (and, for guests, due dates) current on the server,
 * so a scroll-time reminder says how many reviews are really waiting. In the Android app it does the
 * same for the native scroll guard. Debounced; no-op when off.
 */
export function PushSync() {
  const { ready, notebooks, profile, updateProfile } = useLinkly();
  const latest = useRef({ notebooks, profile });
  useEffect(() => {
    latest.current = { notebooks, profile };
  });
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const apps = profile.distractingApps ?? [];
      syncPush({ times: profile.scrollTimes ?? DEFAULT_SCROLL_TIMES, apps, notebooks }).catch(() => {});
      // Android app: keep the native guard's apps and due dates current while it's on.
      if (hasNativeGuard())
        nativeGuard
          .status()
          .then((s) => (s.enabled ? nativeGuard.configure(true, apps, notebooks, latest.current.profile) : null))
          .catch(() => {});
    }, 15_000);
    return () => clearTimeout(t);
  }, [ready, notebooks, profile.scrollTimes, profile.distractingApps]);

  // Earned scroll time in the Android app: tell the phone within a second when a set earns minutes or the
  // daily reviews are done (someone may switch to their app right after), and take back the time it measured.
  const earn = ready ? JSON.stringify(nativeEarn(profile, notebooks)) : "";
  useEffect(() => {
    if (!earn || !hasNativeGuard()) return;
    const sync = () =>
      nativeGuard
        .status()
        .then((s) => {
          if (s.earnDay && s.spentMs) updateProfile((p) => mergeSpent(p, s.earnDay!, s.spentMs!));
          const { notebooks: nbs, profile: p } = latest.current;
          return s.enabled ? nativeGuard.configure(true, p.distractingApps ?? [], nbs, p) : null;
        })
        .catch(() => {});
    const t = setTimeout(sync, 800);
    const onVis = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [earn, updateProfile]);
  return null;
}
