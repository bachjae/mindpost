"use client";
// Runs one Stickwell AI task on the on-device model, with the same instructions, JSON repair and
// validation the server models use.
import type { Task, TaskIn, TaskOut } from "../schemas";
import { maxTokensFor as serverTokens, runWithModel } from "../pipeline";
import { generateLocal } from "./engine";
import { localChat } from "./chat";

/** Most new tokens a reply may need on the device (a little less room than a server model gets). */
export function maxTokensFor(task: Task): number {
  if (task === "notes") return 2400;
  if (task === "generate") return 1800;
  return serverTokens(task);
}

export async function runLocal<T extends Task>(task: T, input: TaskIn<T>, signal?: AbortSignal): Promise<TaskOut<T>> {
  // Reading photos needs a model that sees images; the device's text reader handles those instead.
  if (task === "transcribe") throw new Error("Photos are read by the device's text reader.");
  // Talk gets short, concrete steps built for small models, with its rules enforced in code.
  if (task === "chat") {
    return (await localChat(input as TaskIn<"chat">, (system, user, maxTokens, temperature) => generateLocal(system, user, { maxTokens, temperature, signal }))) as TaskOut<T>;
  }
  let deviceErr: unknown;
  try {
    return await runWithModel(
      (ask) =>
        generateLocal(ask.system, ask.retry ? `${ask.user}\n\nYour last reply:\n${ask.retry.text.slice(0, 3000)}\n\n${ask.retry.problem}` : ask.user, {
          maxTokens: ask.maxTokens,
          temperature: ask.temperature,
          signal,
        }).catch((e: unknown) => {
          deviceErr = e;
          throw e;
        }),
      task,
      input,
      // Single-text answers (a question, the key points): small models often skip the JSON. Plain text is fine.
      { embedSchema: true, warmRetry: true, loosePlain: true, tokens: maxTokensFor },
    );
  } catch (e) {
    // The device's own problems (stopped, out of memory) are shown as they are; unusable answers get one plain message.
    if (e === deviceErr) throw e;
    if (e instanceof Error && /couldn't write notes/i.test(e.message)) throw e;
    throw new Error("The on-device AI got confused. Please try again.");
  }
}
