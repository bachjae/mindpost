import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

type Row = { email: string; fading: number; streak: number; unsubscribe_token: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function emailHtml(origin: string, r: Row) {
  const unsub = `${origin}/unsubscribe?token=${encodeURIComponent(r.unsubscribe_token)}`;
  const streak = r.streak > 0 ? `<p style="margin:0 0 16px">You're on a <strong>${r.streak}-day streak</strong>. Five minutes keeps it going.</p>` : "";
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1b1b19">
<h2 style="margin:0 0 12px">${r.fading} ${r.fading === 1 ? "review is" : "reviews are"} due</h2>
<p style="margin:0 0 16px">A few questions from your notes are due. A short review now keeps them from slipping.</p>
${streak}
<p style="margin:0 0 24px"><a href="${esc(origin)}/session" style="background:#1b1b19;color:#f5f3ec;text-decoration:none;padding:12px 22px;border-radius:3px;font-weight:600;display:inline-block">Review now</a></p>
<p style="font-size:12px;color:#77746b;margin:0">You're getting this because you turned on study reminders. <a href="${esc(unsub)}" style="color:#77746b">Unsubscribe</a></p>
</div>`;
}

export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cron = process.env.CRON_SECRET;
  const resend = process.env.RESEND_API_KEY;

  if (!cron || request.headers.get("authorization") !== `Bearer ${cron}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!url || !anon || !resend) {
    return Response.json({ skipped: "missing Supabase or RESEND_API_KEY configuration" });
  }

  const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("nudge_batch", { secret: cron });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const origin = process.env.APP_URL ?? "https://linkly.vercel.app";
  const from = process.env.NUDGE_FROM ?? "Lin from Stickwell <lin@linkly.app>";
  const rows = ((data ?? []) as Row[]).filter((r) => r.fading > 0);
  const sent: string[] = [];
  let failed = 0;

  for (const r of rows) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resend}`, "content-type": "application/json" },
        body: JSON.stringify({
          from,
          to: r.email,
          subject: `${r.fading} reviews due in Stickwell`,
          html: emailHtml(origin, r),
          headers: { "List-Unsubscribe": `<${origin}/unsubscribe?token=${r.unsubscribe_token}>` },
        }),
      });
      if (res.ok) sent.push(r.email);
      else failed++;
    } catch {
      failed++;
    }
  }

  if (sent.length) {
    const { error: markErr } = await sb.rpc("mark_nudged", { secret: cron, emails: sent });
    if (markErr) return Response.json({ sent: sent.length, failed, markError: markErr.message }, { status: 500 });
  }
  return Response.json({ candidates: (data ?? []).length, eligible: rows.length, sent: sent.length, failed });
}
