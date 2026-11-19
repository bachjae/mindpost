import { NextResponse } from "next/server";
import { TASKS, type Task } from "@/lib/ai/schemas";
import { runTask, aiMode, aiModel } from "@/lib/ai/run";
import { rateLimit } from "@/lib/ai/rateLimit";

export const maxDuration = 60;

export async function POST(req: Request, ctx: RouteContext<"/api/ai/[task]">) {
  const { task } = await ctx.params;
  // Own keys only: "toString" or "constructor" are "in" every object and would crash below.
  if (!Object.hasOwn(TASKS, task)) return NextResponse.json({ error: "Unknown task" }, { status: 404 });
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
    const status = (e as { status?: unknown }).status;
    console.error(`[ai:${task}]`, status ?? "", msg);
    // The hosted model's own rate limit or quota: pass it on as 429, so the app waits and tries again.
    if (status === 429) {
      return NextResponse.json({ error: "The AI is busy right now. Try again in a minute." }, { status: 429, headers: { "retry-after": "30" } });
    }
    // Local Ollama setup problems ("not running", "model not pulled") are worth showing as-is.
    const showRaw = task === "transcribe" || (aiMode() === "ollama" && msg.startsWith("Ollama"));
    return NextResponse.json({ error: showRaw ? msg : "The tutor could not answer that. Please try again." }, { status: 502 });
  }
}

export async function GET() {
  return NextResponse.json({ mode: aiMode(), model: await aiModel() });
}
