import "server-only";
import type { Task, TaskIn, TaskOut } from "./schemas";
import { runMock } from "./mock";

export function aiMode(): "gemini" | "demo" {
  return process.env.GEMINI_API_KEY && process.env.AI_PROVIDER !== "demo" ? "gemini" : "demo";
}

/** One swappable entry point for every AI task. */
export async function runTask<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  if (aiMode() === "gemini") {
    const { runGemini } = await import("./gemini");
    return runGemini(task, input);
  }
  return runMock(task, input);
}
