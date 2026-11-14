"use client";
import type { Task, TaskIn, TaskOut } from "./schemas";
import { apiUrl, APP_BUILD } from "../api";

export class AiError extends Error {}

export async function callAi<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  let res: Response;
  try {
    res = await fetch(apiUrl(`/api/ai/${task}`), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    // The Android app works offline: fall back to the simple built-in AI (no model, word matching).
    if (APP_BUILD) return offline(task, input);
    throw new AiError("You seem to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiError(data.error ?? "Something went wrong. Please try again.");
  return data as TaskOut<T>;
}

async function offline<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const [{ TASKS }, { runMock }] = await Promise.all([import("./schemas"), import("./mock")]);
  const parsed = TASKS[task].in.safeParse(input);
  if (!parsed.success) throw new AiError("Something went wrong. Please try again.");
  try {
    return await runMock(task, parsed.data as never);
  } catch (e) {
    throw new AiError(e instanceof Error ? e.message : "This needs a connection. Try again when you're online.");
  }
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
