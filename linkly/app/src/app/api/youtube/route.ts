import { GEMINI_DEFAULT_MODEL } from "@/lib/ai/gemini-core";
import { transcribeYoutube } from "@/lib/ai/gemini-video";
import { geminiModel } from "@/lib/ai/gemini";
import { rateLimit } from "@/lib/ai/rateLimit";
import { aiMode } from "@/lib/ai/run";
import { NEEDS_KEY, UNREADABLE } from "@/lib/import/youtube";

export const maxDuration = 300; // a long lecture takes a few minutes

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!rateLimit(`${ip}:video`, 1, 4)) return Response.json({ error: "Too many videos at once. Try again in a minute." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const id = body?.id;
  if (typeof id !== "string" || !/^[\w-]{11}$/.test(id)) return Response.json({ error: "That isn’t a YouTube video link." }, { status: 400 });
  const key = process.env.GEMINI_API_KEY;
  if (aiMode() !== "gemini" || !key) return Response.json({ error: NEEDS_KEY }, { status: 501 });
  // Gemma can't watch video.
  const model = /^gemma/i.test(geminiModel()) ? GEMINI_DEFAULT_MODEL : geminiModel();
  try {
    return Response.json({ text: await transcribeYoutube(key, model, id) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    console.error("[youtube]", msg);
    if (/RESOURCE_EXHAUSTED|quota|rate limit|\b429\b/i.test(msg)) return Response.json({ error: "The AI is busy. Try again in a minute." }, { status: 429 });
    return Response.json({ error: UNREADABLE }, { status: 502 });
  }
}
