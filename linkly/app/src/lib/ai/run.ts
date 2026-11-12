import "server-only";
import type { Task, TaskIn, TaskOut } from "./schemas";
import { runMock } from "./mock";
import { fixOutput } from "./fixups";

export type AiMode = "ollama" | "gemini" | "demo";

/**
 * Which model answers. Set AI_PROVIDER to "ollama", "gemini" or "demo".
 * Unset: Gemini when GEMINI_API_KEY is present, otherwise the offline demo.
 */
export function aiMode(): AiMode {
  const p = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (p === "ollama") return "ollama";
  if (p === "demo") return "demo";
  if (p === "gemini") return process.env.GEMINI_API_KEY ? "gemini" : "demo";
  return process.env.GEMINI_API_KEY ? "gemini" : "demo";
}

export async function aiModel(): Promise<string | null> {
  const mode = aiMode();
  if (mode === "ollama") return (await import("./ollama")).ollamaModel();
  if (mode === "gemini") return (await import("./gemini")).geminiModel();
  return null;
}

/** One swappable entry point for every AI task. */
export async function runTask<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const mode = aiMode();
  if (mode === "ollama") {
    const { runOllama } = await import("./ollama");
    return fixOutput(task, input, await runOllama(task, input));
  }
  if (mode === "gemini") {
    const { runGemini } = await import("./gemini");
    return fixOutput(task, input, await runGemini(task, input));
  }
  return runMock(task, input);
}
