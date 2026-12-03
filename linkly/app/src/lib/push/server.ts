import "server-only";
import webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { appList } from "../guard";

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
  apps: string[];
  due: number;
  fresh: number;
}

export function pushConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:hello@linkly.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  ready = true;
}

export function anonDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** What the reminder says. Null when there is nothing worth interrupting for. */
export function reminderText(t: Pick<PushTarget, "apps" | "due" | "fresh">, test = false): { title: string; body: string; url: string } | null {
  const before = t.apps.length ? `before ${appList(t.apps)}` : "before you start scrolling";
  if (t.due > 0) {
    return {
      title: `${t.due} ${t.due === 1 ? "review is" : "reviews are"} waiting`,
      body: `5 minutes ${before}? They're starting to fade.`,
      url: "/nudge",
    };
  }
  if (t.fresh > 0) {
    return { title: `${t.fresh} new ${t.fresh === 1 ? "connection" : "connections"} to learn`, body: `One quick lesson ${before}?`, url: "/nudge" };
  }
  if (test) return { title: "Reminders are on", body: `Stickwell will check in ${before} at the times you picked.`, url: "/nudge" };
  return null;
}

export type SendResult = "sent" | "gone" | "failed";

export async function sendPush(t: PushTarget, msg: { title: string; body: string; url: string }): Promise<SendResult> {
  setup();
  try {
    await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(msg), { TTL: 60 * 30, urgency: "normal" });
    return "sent";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "failed";
  }
}
