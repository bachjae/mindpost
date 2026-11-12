// Builds the messages every model provider sends (server models and the on-device model share these).
import type { Task, TaskIn } from "./schemas";
import { PERSONA, TASK_PROMPTS } from "./prompts";
import { schemaFor } from "./json";

/** System text: persona + task rules + (optionally) the JSON schema the reply must match. */
export function systemText(task: Task, withSchema = true): string {
  const base = `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}`;
  return withSchema
    ? `${base}\n\nRespond with one JSON object only (no markdown, no comments), matching this JSON schema:\n${JSON.stringify(schemaFor(task))}`
    : `${base}\n\nRespond with JSON only, matching the schema.`;
}

/** User text for a task. Photos are attached separately by each provider. */
export function userText<T extends Task>(task: T, input: TaskIn<T>): string {
  return task === "transcribe" ? "Transcribe these notes." : `INPUT (JSON):\n${JSON.stringify(input)}`;
}

/** Lower = steadier. Grading must be consistent; the rest can be a little livelier. */
export function temperatureFor(task: Task): number {
  return task === "grade" || task === "extract" || task === "tidy" || task === "transcribe" ? 0.2 : 0.6;
}

/** Most new tokens a reply may need (keeps a small on-device model from rambling). */
export function maxTokensFor(task: Task): number {
  if (task === "extract") return 2600;
  if (task === "tidy" || task === "transcribe") return 3000;
  if (task === "diagram" || task === "walkthrough" || task === "suggest") return 1600;
  if (task === "summary" || task === "summaryFeedback") return 900;
  return 600;
}
