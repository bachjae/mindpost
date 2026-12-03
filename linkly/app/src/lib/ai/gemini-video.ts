// A public YouTube video written down by Gemini, from its link.
import { GoogleGenAI } from "@google/genai";

const PROMPT = `Write down what is taught in this video so a student can study from it.
Follow what is said closely and in order, in the language it is spoken in. Include formulas, definitions, steps, names and numbers.
When something is written or drawn on screen that isn't said aloud, add it where it appears.
Plain text only: no timestamps, no comments of your own. Leave out sponsors, greetings and requests to subscribe.
Start a new paragraph when the topic changes. If the video can't be read, reply with an empty line.`;

/** One frame every five seconds: enough for slides and boards, and it lets a long lecture fit in one request. */
const FPS = 0.2;

export async function transcribeYoutube(apiKey: string, model: string, id: string): Promise<string> {
  const ai = new GoogleGenAI({ apiKey });
  const res = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ fileData: { fileUri: `https://www.youtube.com/watch?v=${id}` }, videoMetadata: { fps: FPS } }, { text: PROMPT }] }],
    config: { temperature: 0 },
  });
  const text = (res.text ?? "").trim();
  if (text.length < 20) throw new Error("empty");
  return text;
}
