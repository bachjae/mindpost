// A recording written down by Gemini (with the student's own key). Much faster than the on-device speech
// model for a long lecture, and better with names and technical terms. Short files travel inside the request;
// long ones are uploaded to Google first (the Files API), used once, and deleted.
import { createPartFromUri, FileState, GoogleGenAI } from "@google/genai";

const INLINE_LIMIT = 12 * 1024 * 1024; // requests carry at most ~20 MB, and base64 adds a third

const PROMPT = `Write down everything that is said in this recording, word for word, in the language it is spoken in.
Plain text only: no timestamps, no summary, no comments of your own. Start a new paragraph when the topic changes.
Spell technical terms and names correctly. If nothing is said, reply with an empty line.`;

/** The audio type to tell Google, from the file's own type or its name. */
export function audioMime(file: { name?: string; type: string }): string {
  if (/^(audio|video)\//.test(file.type)) return file.type;
  const ext = (file.name ?? "").toLowerCase().match(/\.(\w+)$/)?.[1] ?? "";
  const map: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", webm: "audio/webm", aac: "audio/aac", flac: "audio/flac", mp4: "video/mp4", mov: "video/quicktime", m4v: "video/mp4", "3gp": "video/3gpp", amr: "audio/amr" };
  return map[ext] ?? "audio/mpeg";
}

async function toBase64(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function transcribeWithGemini(apiKey: string, model: string, file: Blob & { name?: string }, onStep?: (note: string) => void): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const mimeType = audioMime(file);
  let part: unknown;
  let uploaded: string | undefined;
  if (file.size <= INLINE_LIMIT) {
    part = { inlineData: { mimeType, data: await toBase64(file) } };
  } else {
    onStep?.("Sending the recording");
    let f = await ai.files.upload({ file, config: { mimeType } });
    uploaded = f.name;
    // Google gets a long recording ready before it can be used.
    for (let i = 0; f.state === FileState.PROCESSING && i < 90; i++) {
      await wait(2000);
      f = await ai.files.get({ name: f.name! });
    }
    if (f.state !== FileState.ACTIVE || !f.uri) throw new Error("Google couldn't read that recording.");
    part = createPartFromUri(f.uri, f.mimeType ?? mimeType);
  }
  try {
    onStep?.("Writing it down");
    const res = await ai.models.generateContent({ model, contents: [{ role: "user", parts: [part, { text: PROMPT }] }] as never, config: { temperature: 0 } });
    return (res.text ?? "").trim();
  } finally {
    if (uploaded) void ai.files.delete({ name: uploaded }).catch(() => {});
  }
}
