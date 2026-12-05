// YouTube links. A video is written down by Gemini, which accepts public YouTube links directly
// (https://ai.google.dev/gemini-api/docs/video-understanding): nothing is downloaded or scraped here.
import { apiUrl } from "../api";
import { geminiError, geminiKey } from "../ai/key";

const ID = /^[\w-]{11}$/;

/** The video a link points to, or null when it isn't a YouTube video link. */
export function youtubeId(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id: string | null | undefined = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, kind, rest] = url.pathname.split("/");
    id = kind === "watch" ? url.searchParams.get("v") : ["shorts", "live", "embed", "v"].includes(kind) ? rest : null;
  }
  return id && ID.test(id) ? id : null;
}

export const youtubeUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

const STAMP = /^\s*\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*$/;
const LEAD = /^\s*\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s+/;

/** A transcript copied from YouTube's own "Show transcript" panel, without its timestamps. Anything else comes back as it was. */
export function cleanTranscript(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const stamped = lines.filter((l) => STAMP.test(l) || LEAD.test(l)).length;
  if (stamped < 4 || stamped / lines.length < 0.4) return text;
  return lines
    .filter((l) => !STAMP.test(l))
    .map((l) => l.replace(LEAD, "").trim())
    .join(" ");
}

/** The video's title, from YouTube's public embed lookup. Only used to name the notes, so failing is fine. */
export async function youtubeTitle(id: string): Promise<string | null> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(youtubeUrl(id))}`, { signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === "string" ? data.title.slice(0, 200) : null;
  } catch {
    return null;
  }
}

export const NEEDS_KEY = "To read a video, add a free Gemini key in Settings. Or open “Show transcript” on YouTube, copy it, and paste it here.";
export const UNREADABLE = "That video couldn’t be read. It has to be public. You can also paste its transcript here.";

/** What is said and shown in a video, written down. */
export async function readYoutube(id: string): Promise<string> {
  const key = geminiKey();
  if (key) {
    const [{ transcribeYoutube }, { GEMINI_DEFAULT_MODEL }] = await Promise.all([import("../ai/gemini-video"), import("../ai/gemini-core")]);
    try {
      return await transcribeYoutube(key, GEMINI_DEFAULT_MODEL, id);
    } catch (e) {
      const err = geminiError(e);
      throw new Error(err.status === 502 || err.status === 401 && /permission/i.test(String(e)) ? UNREADABLE : err.message);
    }
  }
  let res: Response;
  try {
    res = await fetch(apiUrl("/api/youtube"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
  } catch {
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || !data.text) throw new Error(data.error ?? UNREADABLE);
  return data.text;
}
