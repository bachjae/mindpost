"use client";
import { apiUrl } from "@/lib/api";
// Browser side of scroll-time reminders: service worker, Web Push subscription, and keeping the
// server's copy of this device's settings (and due dates, for guests) up to date.
import { getSupabase } from "../supabase";
import { idb } from "../store/idb";
import { newLinks } from "../srs";
import type { Notebook } from "../types";
import { appName } from "../guard";

const TOKEN_KEY = "push_token";
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport = "ok" | "no-server" | "unsupported" | "ios-install" | "denied" | "android-app";

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** Inside the Stickwell Android app (Capacitor WebView), which has no Web Push. */
export function inAndroidApp(): boolean {
  return !!(window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
}

export function pushSupport(): PushSupport {
  if (inAndroidApp()) return "android-app";
  if (!VAPID_PUBLIC_KEY || !getSupabase()) return "no-server";
  const capable = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIos() && !isStandalone()) return "ios-install"; // iOS only allows push for Home Screen apps
  if (!capable) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration() {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

export async function pushToken(): Promise<string | null> {
  return (await idb.get<string>(TOKEN_KEY).catch(() => undefined)) ?? null;
}

interface Settings {
  times: string[];
  apps: string[];
  notebooks: Notebook[];
}

/** Due dates of everything scheduled, and how many connections are still to learn. */
export function dueSnapshot(notebooks: Notebook[]) {
  const due: string[] = [];
  for (const nb of notebooks) {
    for (const m of nb.maps) for (const l of m.links) if (l.card) due.push(l.card.due);
    for (const myth of nb.myths) if (myth.status === "active" && myth.card) due.push(myth.card.due);
    for (const c of nb.flashcards ?? []) if (c.card) due.push(c.card.due);
  }
  due.sort();
  return { due: due.slice(0, 5000), fresh: newLinks(notebooks).length };
}

async function save(token: string, sub: PushSubscription, s: Settings) {
  const json = sub.toJSON();
  const { due, fresh } = dueSnapshot(s.notebooks);
  const { error } = await getSupabase()!.rpc("push_save", {
    p_token: token,
    p_endpoint: json.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
    p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    p_times: s.times,
    p_apps: s.apps.map(appName),
    p_due_at: due,
    p_fresh: fresh,
  });
  if (error) throw new Error("Couldn't save your reminder settings. Try again.");
}

/** Ask for permission (must run from a tap), subscribe, and save. */
export async function enablePush(s: Settings): Promise<void> {
  const support = pushSupport();
  if (support !== "ok") throw new Error(support);
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("denied");
  const reg = await registration();
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  const token = (await pushToken()) ?? crypto.randomUUID();
  await save(token, sub, s);
  await idb.set(TOKEN_KEY, token);
}

/** Update times/apps/due dates if this device has reminders on. Quietly does nothing otherwise. */
export async function syncPush(s: Settings): Promise<void> {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return;
  const token = await pushToken();
  if (!token) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await save(token, sub, s);
}

export async function disablePush(): Promise<void> {
  const token = await pushToken();
  if (token) await getSupabase()?.rpc("push_delete", { p_token: token });
  await idb.del(TOKEN_KEY).catch(() => {});
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration("/") : undefined;
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
}

export async function testPush(): Promise<void> {
  const token = await pushToken();
  if (!token) throw new Error("Turn reminders on first.");
  const res = await fetch(apiUrl("/api/push/test"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Couldn't send a test.");
}
