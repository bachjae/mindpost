"use client";
import type { Task, TaskIn, TaskOut } from "./schemas";

export class AiError extends Error {}

export async function callAi<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${task}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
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
