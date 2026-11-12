// Safety net applied to every model's answer: rules the app depends on are enforced in code,
// because small models sometimes ignore them.
import type { Task, TaskIn, TaskOut } from "./schemas";

const LOW_EFFORT = /^\s*(i\s*(do\s*not|don'?t)\s*know|idk|dunno|no idea|not sure|no clue|just tell me|tell me|skip|pass|\?+|\.+)?\s*$/i;

export function isLowEffort(answer: string): boolean {
  const a = answer.trim();
  return LOW_EFFORT.test(a) || a.replace(/[^\p{L}\p{N}]/gu, "").length < 3;
}

export function fixOutput<T extends Task>(task: T, input: TaskIn<T>, out: TaskOut<T>): TaskOut<T> {
  if (task === "grade") {
    const i = input as TaskIn<"grade">;
    const o = { ...(out as TaskOut<"grade">) };
    // "idk" never counts as an attempt and never gets the answer handed over.
    if (isLowEffort(i.answer)) {
      return { ...o, verdict: "low_effort", excellent: false, reveal: null, misconception: null, followUp: o.followUp || i.question, feedback: "Give it a real try, even a rough guess helps me help you." } as TaskOut<T>;
    }
    if (o.verdict === "correct") return { ...o, followUp: "", reveal: null } as TaskOut<T>;
    o.excellent = false;
    if (i.mustReveal && !o.reveal) {
      // Last rung of the hint ladder: the student must get the answer.
      const answer = i.link?.reason || i.myth?.correction || o.sources[0] || o.followUp || "Look at this part of your notes again.";
      o.reveal = {
        answer,
        explanation: i.link ? `That is why ${i.link.source.label} and ${i.link.target.label} are linked.` : "",
        checkQuestion: "Now say it back in your own words.",
      };
      o.followUp = "";
    }
    if (!i.mustReveal) {
      o.reveal = null; // never hand over the answer early
      if (!o.followUp.trim()) o.followUp = i.attempt <= 1 ? "What do your notes say connects these two ideas?" : `Hint: look at the part of your notes about ${i.link?.target.label ?? "this idea"}.`;
    }
    return o as TaskOut<T>;
  }
  if (task === "chat") {
    const i = input as TaskIn<"chat">;
    const o = { ...(out as TaskOut<"chat">) };
    const last = [...i.messages].reverse().find((m) => m.role === "student")?.text ?? "";
    if (isLowEffort(last)) o.countsAsAttempt = false;
    if (i.messages.filter((m) => m.role === "student").length === 1) o.countsAsAttempt = false; // a brand-new question isn't an attempt
    if (!i.allowReveal && o.kind === "reveal") o.kind = "hint";
    return o as TaskOut<T>;
  }
  if (task === "question") {
    const o = out as TaskOut<"question">;
    const q = o.question.trim();
    return { question: q && !/[?.!]$/.test(q) ? `${q}?` : q } as TaskOut<T>;
  }
  return out;
}
