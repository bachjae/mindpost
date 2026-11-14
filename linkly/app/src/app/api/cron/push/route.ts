import { anonDb, pushConfigured, reminderText, sendPush, type PushTarget } from "@/lib/push/server";

export const dynamic = "force-dynamic";

/** Scroll-time reminders. Called every ~10 minutes (pg_cron in Supabase, see the migration). */
export async function GET(request: Request) {
  const cron = process.env.CRON_SECRET;
  if (!cron || request.headers.get("authorization") !== `Bearer ${cron}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const sb = anonDb();
  if (!sb || !pushConfigured()) return Response.json({ skipped: "missing Supabase or VAPID configuration" });

  const { data, error } = await sb.rpc("push_batch", { secret: cron });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const rows = (data ?? []) as (PushTarget & { token: string })[];
  let sent = 0;
  let quiet = 0;
  let failed = 0;
  const gone: string[] = [];
  await Promise.all(
    rows.map(async (r) => {
      const msg = reminderText(r);
      if (!msg) return void quiet++;
      const res = await sendPush(r, msg);
      if (res === "sent") sent++;
      else if (res === "gone") gone.push(r.token);
      else failed++;
    }),
  );
  if (gone.length) await sb.rpc("push_drop", { secret: cron, tokens: gone });
  return Response.json({ due: rows.length, sent, quiet, failed, removed: gone.length });
}
