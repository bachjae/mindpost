"use client";
import { useEffect } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { syncPush } from "@/lib/push/client";
import { DEFAULT_SCROLL_TIMES } from "@/lib/guard";

/**
 * Keeps this device's reminder settings (and, for guests, due dates) current on the server,
 * so a scroll-time reminder says how many reviews are really waiting. Debounced; no-op when off.
 */
export function PushSync() {
  const { ready, notebooks, profile } = useLinkly();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      syncPush({ times: profile.scrollTimes ?? DEFAULT_SCROLL_TIMES, apps: profile.distractingApps ?? [], notebooks }).catch(() => {});
    }, 15_000);
    return () => clearTimeout(t);
  }, [ready, notebooks, profile.scrollTimes, profile.distractingApps]);
  return null;
}
