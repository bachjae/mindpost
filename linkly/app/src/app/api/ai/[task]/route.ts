import { NextResponse } from "next/server";
import { TASKS, type Task } from "@/lib/ai/schemas";
import { runTask, aiMode, aiModel } from "@/lib/ai/run";
import { rateLimit } from "@/lib/ai/rateLimit";

export const maxDuration = 60;

export async function POST(req: Request, ctx: RouteContext<"/api/ai/[task]">) {
  const { task } = await ctx.params;
  if (!(task in TASKS)) return NextResponse.json({ error: "Unknown task" }, { status: 404 });
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const heavy = task === "extract" || task === "transcribe" || task === "exam" || task === "generate";
  if (!rateLimit(`${ip}:${heavy ? "heavy" : "light"}`, heavy ? 6 : 30, heavy ? 8 : 40)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = TASKS[task as Task].in.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  }
  try {
    const out = await runTask(task as Task, parsed.data as never);
    return NextResponse.json(out, { headers: { "x-ai-mode": aiMode() } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "AI error";
    console.error(`[ai:${task}]`, msg);
    // The model's own "too many requests" (free tiers allow a few a minute): the app waits and asks again.
    if (/RESOURCE_EXHAUSTED|quota|rate limit|\b429\b/i.test(msg)) return NextResponse.json({ error: "The AI is busy. Trying again in a moment." }, { status: 429 });
    // Local Ollama setup problems ("not running", "model not pulled") are worth showing as-is.
    const showRaw = task === "transcribe" || (aiMode() === "ollama" && msg.startsWith("Ollama"));
    return NextResponse.json({ error: showRaw ? msg : "The tutor could not answer that. Please try again." }, { status: 502 });
  }
}

export async function GET() {
  return NextResponse.json({ mode: aiMode(), model: await aiModel() });
}
