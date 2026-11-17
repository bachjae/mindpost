import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { TASKS, type TaskOut } from "@/lib/ai/schemas";
import { parseTaskOutput } from "@/lib/ai/json";
import { DEMO_NOTES } from "@/lib/demo";

type Msg = { role: "student" | "lin"; text: string };
const ask = (messages: Msg[], extra: { goal?: string; realAttempts?: number; allowReveal?: boolean } = {}) =>
  runMock("chat", TASKS.chat.in.parse({ notes: DEMO_NOTES, messages, mode: "guide", realAttempts: extra.realAttempts ?? 0, allowReveal: extra.allowReveal ?? false, goal: extra.goal ?? "" })) as Promise<TaskOut<"chat">>;

describe("Guide me", () => {
  const goal = "How does a plant make glucose?";

  it("starts with a guiding question, not the answer", async () => {
    const r = await ask([{ role: "student", text: goal }], { goal });
    expect(r.kind).toBe("question");
    expect(r.message).not.toMatch(/Calvin cycle/);
  });

  it("credits what the answer got right and asks about what's missing, keeping the original question in view", async () => {
    const first = await ask([{ role: "student", text: goal }]);
    const answer = "It uses light energy from the sun";
    const r = await ask([{ role: "student", text: goal }, { role: "lin", text: first.message }, { role: "student", text: answer }], { goal });
    expect(r.countsAsAttempt).toBe(true);
    expect(r.assessment.right.length).toBeGreaterThan(0);
    expect(r.message).toMatch(/^Yes, /); // reflects their correct part first
    expect(r.assessment.missing).not.toBe("");
    expect(r.message).toContain(r.assessment.missing); // the next question targets the gap
    expect(r.kind).not.toBe("reveal");
  });

  it("makes the step smaller for 'idk' and doesn't count it", async () => {
    const r = await ask([{ role: "student", text: goal }, { role: "lin", text: "What do you know?" }, { role: "student", text: "idk" }], { goal });
    expect(r.countsAsAttempt).toBe(false);
    expect(r.message).toContain("___");
  });

  it("recognises a correct answer and pulls it together", async () => {
    const r = await ask(
      [{ role: "student", text: goal }, { role: "lin", text: "What happens first?" }, { role: "student", text: "Chlorophyll absorbs sunlight, the energy splits water, and in the Calvin cycle the captured energy turns carbon dioxide into glucose" }],
      { goal },
    );
    expect(r.kind).toBe("praise");
    expect(r.assessment.missing).toBe("");
  });

  it("gives the answer once reveals are allowed, crediting what was right", async () => {
    const r = await ask([{ role: "student", text: goal }, { role: "lin", text: "Hint" }, { role: "student", text: "something with energy" }], { goal, realAttempts: 2, allowReveal: true });
    expect(r.kind).toBe("reveal");
    expect(r.message).toMatch(/own words/);
  });

  it("a model reply without an assessment is still accepted", () => {
    const out = parseTaskOutput("chat", JSON.stringify({ message: "What does chlorophyll do?", kind: "question", countsAsAttempt: false, sources: [], outsideNotes: false, saveable: null }));
    expect(out.assessment).toEqual({ right: [], missing: "", wrong: "" });
  });
});
