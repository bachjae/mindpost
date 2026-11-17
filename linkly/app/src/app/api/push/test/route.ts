import { NextResponse } from "next/server";
import { anonDb, pushConfigured, reminderText, sendPush, type PushTarget } from "@/lib/push/server";
import { rateLimit } from "@/lib/ai/rateLimit";

/** "Send a test" in Settings: push a reminder to this device right now. */
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!rateLimit(`${ip}:push-test`, 5, 5)) return NextResponse.json({ error: "Too many tests. Try again in a minute." }, { status: 429 });
  const sb = anonDb();
  if (!sb || !pushConfigured()) return NextResponse.json({ error: "Reminders aren't set up on this server yet." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { token?: string };
  if (!body.token || !/^[0-9a-f-]{36}$/i.test(body.token)) return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  const { data, error } = await sb.rpc("push_test", { p_token: body.token });
  const row = (data as PushTarget[] | null)?.[0];
  if (error || !row) return NextResponse.json({ error: "Turn reminders on first." }, { status: 404 });
  const res = await sendPush(row, reminderText(row, true)!);
  if (res !== "sent") return NextResponse.json({ error: res === "gone" ? "This device stopped accepting reminders. Turn them off and on again." : "Couldn't send. Try again." }, { status: 502 });
  return NextResponse.json({ ok: true });
}
