import "server-only";
import { GEMINI_DEFAULT_MODEL, runGeminiWith } from "./gemini-core";
import { type Task, type TaskIn, type TaskOut } from "./schemas";

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
}

export function runGemini<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  return runGeminiWith(process.env.GEMINI_API_KEY!, geminiModel(), task, input);
}
