"use client";
import type { Task, TaskIn, TaskOut } from "./schemas";

export class AiError extends Error {}

export interface CallOptions {
  /** Status line (and 0..1 progress when known) for slow jobs. Only the on-device AI reports this. */
  onProgress?: (label: string, fraction?: number) => void;
  signal?: AbortSignal;
}

/**
 * Ask Lin's AI. If the student has set up the on-device model, the request never leaves the
 * browser; otherwise it goes to the app's server (a hosted model, or the simple demo matcher).
 */
export async function callAi<T extends Task>(task: T, input: TaskIn<T>, opts: CallOptions = {}): Promise<TaskOut<T>> {
  const { localAiEnabled } = await import("./local/engine");
  if (localAiEnabled()) {
    const { runLocal } = await import("./local/run");
    try {
      return await runLocal(task, input, opts);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new AiError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }
  let res: Response;
  try {
    res = await fetch(`/api/ai/${task}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: opts.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AiError("You seem to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiError(data.error ?? "Something went wrong. Please try again.");
  return data as TaskOut<T>;
}

/** Keep the notes payload small: the most relevant ~12k chars. */
export function notesContext(notes: string, focus: string[] = [], max = 12_000): string {
  if (notes.length <= max) return notes;
  const paras = notes.split(/\n{2,}|\n(?=[-*•#])/);
  const keys = focus.flatMap((f) => f.toLowerCase().split(/\s+/)).filter((w) => w.length > 3);
  const scored = paras.map((p, i) => ({ p, i, s: keys.reduce((n, k) => n + (p.toLowerCase().includes(k) ? 1 : 0), 0) }));
  const picked = scored.sort((a, b) => b.s - a.s || a.i - b.i);
  let out = "";
  const chosen: typeof picked = [];
  for (const x of picked) {
    if (out.length + x.p.length > max) continue;
    chosen.push(x);
    out += x.p;
  }
  return chosen.sort((a, b) => a.i - b.i).map((x) => x.p).join("\n\n");
}
