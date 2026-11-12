"use client";
// Runs one Linkly AI task on the on-device model, with the same prompts, JSON repair and
// validation the server models use.
import type { Task, TaskIn, TaskOut } from "../schemas";
import { maxTokensFor, systemText, temperatureFor, userText } from "../prompt";
import { parseTaskOutput } from "../json";
import { fixOutput } from "../fixups";
import { splitSections } from "../../notes";
import { extractInSteps, type Ask } from "./extract";
import { generateLocal } from "./engine";

export interface LocalRunOptions {
  /** Called with a short status line and, when known, how far along the work is (0..1). */
  onProgress?: (label: string, fraction?: number) => void;
  signal?: AbortSignal;
}

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function runLocal<T extends Task>(task: T, input: TaskIn<T>, opts: LocalRunOptions = {}): Promise<TaskOut<T>> {
  const ask: Ask = (system, user, maxTokens) => generateLocal(system, user, { maxTokens, temperature: temperatureFor(task), signal: opts.signal });

  if (task === "extract") {
    const out = await extractInSteps(input as TaskIn<"extract">, ask, (done, total, label) => opts.onProgress?.(label, total ? done / total : undefined));
    return out as TaskOut<T>;
  }

  if (task === "tidy") {
    // Long recordings are tidied a few minutes at a time so nothing falls off the end.
    const parts = splitSections((input as TaskIn<"tidy">).transcript, 5000, 7000);
    const notes: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      opts.onProgress?.(parts.length > 1 ? `Tidying part ${i + 1} of ${parts.length}…` : "Tidying your notes…", i / parts.length);
      const text = await ask(systemText("tidy"), userText("tidy", { transcript: parts[i] }), maxTokensFor("tidy"));
      try {
        notes.push(parseTaskOutput("tidy", text).notes.trim());
      } catch {
        notes.push(parts[i]); // keep the raw words rather than lose them
      }
    }
    return { notes: notes.filter(Boolean).join("\n\n") } as TaskOut<T>;
  }

  const system = systemText(task);
  const user = userText(task, input);
  const image = task === "transcribe" ? base64ToBlob((input as TaskIn<"transcribe">).dataBase64, (input as TaskIn<"transcribe">).mimeType) : undefined;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await generateLocal(system, attempt ? `${user}\n\nReply with the JSON object only. Keep it short and complete.` : user, {
      maxTokens: maxTokensFor(task),
      // A retry samples a little so it doesn't repeat the same mistake.
      temperature: attempt ? Math.max(0.5, temperatureFor(task)) : temperatureFor(task),
      image,
      signal: opts.signal,
    });
    try {
      return fixOutput(task, input, parseTaskOutput(task, text));
    } catch (e) {
      lastErr = e;
      // A photo of notes just needs the words: accept plain text if the model skipped the JSON.
      if (task === "transcribe" && text.trim()) return { text: text.trim() } as TaskOut<T>;
    }
  }
  throw lastErr instanceof Error ? new Error("Lin got confused. Please try again.") : lastErr;
}
