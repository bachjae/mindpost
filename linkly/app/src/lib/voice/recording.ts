"use client";
// A recording file turned into text by the best means at hand: Gemini when the student has added their own key
// (fast, and good with technical words), otherwise the speech model on this device (nothing leaves it).
import { geminiError, geminiKey } from "../ai/key";
import { transcribeFile } from "./file";
import { resolveModel, type SpeechModelChoice } from "./models";

/**
 * `onProgress` gets how far along it is (0..1, or null when it can't be known) and a few words on what is happening.
 * Falls back to the device when Gemini can't be reached; a refused key is reported instead.
 */
export async function transcribeRecording(file: File, choice: SpeechModelChoice | undefined, onProgress?: (done: number | null, note: string) => void): Promise<string> {
  const key = geminiKey();
  if (key) {
    try {
      const [{ transcribeWithGemini }, { GEMINI_DEFAULT_MODEL }] = await Promise.all([import("../ai/gemini-audio"), import("../ai/gemini-core")]);
      const text = await transcribeWithGemini(key, GEMINI_DEFAULT_MODEL, file, (note) => onProgress?.(null, note));
      if (text) return text;
    } catch (e) {
      const err = geminiError(e);
      if (err.status === 401) throw new Error(err.message);
      // Busy, offline or over the free limit: the device can still do it.
    }
  }
  const model = await resolveModel(choice);
  return transcribeFile(file, model, (done) => onProgress?.(done, done ? `Writing it down, ${Math.round(done * 100)}%` : "Getting the speech model (first time only)"));
}
