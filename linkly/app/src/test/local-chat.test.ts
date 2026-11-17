import { describe, expect, it } from "vitest";
import { cleanReply, localChat, readJudgement, relevantFacts } from "@/lib/ai/local/chat";
import { TASKS } from "@/lib/ai/schemas";
import { DEMO_NOTES } from "@/lib/demo";

const goal = "How does a plant make glucose?";
type Msg = { role: "student" | "lin"; text: string };
const input = (messages: Msg[], extra: { realAttempts?: number; allowReveal?: boolean; mode?: "guide" | "explain" } = {}) =>
  TASKS.chat.in.parse({ notes: DEMO_NOTES, messages, mode: extra.mode ?? "guide", realAttempts: extra.realAttempts ?? 0, allowReveal: extra.allowReveal ?? false, goal });

/** A scripted stand-in for the on-device model: judge calls get `judge`, everything else gets `say`. */
function fake(judge: string, say = "What happens to the light energy next?") {
  const calls: string[] = [];
  const gen = async (system: string) => {
    calls.push(system);
    return system.startsWith("Compare the STUDENT ANSWER") ? judge : say;
  };
  return { gen, calls };
}

describe("on-device Guide me (small models)", () => {
  it("sends only the relevant note sentences, most related first in note order", () => {
    const facts = relevantFacts(DEMO_NOTES, goal);
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.some((f) => /Calvin cycle/.test(f))).toBe(true);
  });

  it("reads flat or messy judgements, and treats unreadable ones as nothing judged", () => {
    expect(readJudgement('{"right": ["light energy"], "wrong": "none", "missing": "the Calvin cycle", "reached": false}')).toEqual({ right: "light energy", wrong: "", missing: "the Calvin cycle", reached: false });
    expect(readJudgement("I think the student is right")).toEqual({ right: "", wrong: "", missing: "", reached: false });
    expect(cleanReply('Tutor: "What does chlorophyll do?"\n\nExtra text')).toBe("What does chlorophyll do?");
  });

  it("a new question gets a first step, never the answer, and isn't an attempt", async () => {
    const { gen, calls } = fake("{}");
    const r = await localChat(input([{ role: "student", text: goal }]), gen);
    expect(r.kind).toBe("question");
    expect(r.countsAsAttempt).toBe(false);
    expect(calls.some((c) => c.startsWith("Compare"))).toBe(false); // nothing to judge yet
  });

  it("credits the right part, explains the wrong part, and asks one question", async () => {
    const { gen } = fake('{"right": "light energy from the sun", "wrong": "absorbs oxygen", "missing": "the Calvin cycle", "reached": false}', "That part isn't right: plants release oxygen.");
    const r = await localChat(input([{ role: "student", text: goal }, { role: "lin", text: "What do plants need?" }, { role: "student", text: "light energy from the sun and it absorbs oxygen" }]), gen);
    expect(r.kind).toBe("question");
    expect(r.countsAsAttempt).toBe(true);
    expect(r.message).toMatch(/^Yes, "light energy from the sun" is part of it\./);
    expect(r.message).toContain("plants release oxygen");
    expect(r.assessment).toEqual({ right: ["light energy from the sun"], missing: "the Calvin cycle", wrong: "absorbs oxygen" });
  });

  it("'idk' gets a fill-the-gap hint from the notes and doesn't count as an attempt", async () => {
    const { gen, calls } = fake("{}");
    const r = await localChat(input([{ role: "student", text: goal }, { role: "lin", text: "What do plants need?" }, { role: "student", text: "idk" }]), gen);
    expect(r.kind).toBe("hint");
    expect(r.countsAsAttempt).toBe(false);
    expect(r.message).toContain("___");
    expect(calls).toHaveLength(0); // no model call needed
  });

  it("a correct answer is praised; out of tries, the answer is given", async () => {
    const praise = await localChat(input([{ role: "student", text: goal }, { role: "lin", text: "Next?" }, { role: "student", text: "chlorophyll absorbs light and the Calvin cycle turns carbon dioxide into glucose" }]), fake('{"right": "all of it", "wrong": "", "missing": "", "reached": true}', "That's it. You've got the key steps.").gen);
    expect(praise.kind).toBe("praise");
    const reveal = await localChat(input([{ role: "student", text: goal }, { role: "lin", text: "Hint" }, { role: "student", text: "something with energy" }], { realAttempts: 2, allowReveal: true }), fake('{"right": "", "missing": "the Calvin cycle", "reached": false}', "Here is how it works. Can you say it back?").gen);
    expect(reveal.kind).toBe("reveal");
  });

  it("explain mode answers straight away", async () => {
    const r = await localChat(input([{ role: "student", text: goal }], { mode: "explain" }), fake("{}", "Plants make glucose in the Calvin cycle. What does the cycle need?").gen);
    expect(r.kind).toBe("reveal");
  });
});
