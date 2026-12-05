import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { chatPrompt, notesPrompt } from "@/lib/ai/prompts";
import { TASKS, type TaskOut } from "@/lib/ai/schemas";
import { localChat } from "@/lib/ai/local/chat";
import { DEMO_NOTES } from "@/lib/demo";
import { addRecap, dueByDay, explainRecap, ideaCounts, ideasOf, leaning, learnerNote, standing, styleFor, weakIdeas } from "@/lib/learner";
import { emptyNotebook } from "@/lib/notebook";
import { examPlan, topicsByNeed } from "@/lib/plan";
import { schedule } from "@/lib/srs";
import { linkTerms } from "@/lib/studyGuide";
import { DEFAULT_PROFILE, type Notebook, type Recap, type StoredCard } from "@/lib/types";
import { addDays, dayKey } from "@/lib/util";

const now = new Date("2026-03-10T10:00:00");
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
const missed = schedule(null, 1, ago(0.1));
const good = (): StoredCard => schedule(schedule(schedule(null, 3, ago(12)), 3, ago(9)), 4, ago(1));
let n = 0;
const card = (front: string, back: string, c: StoredCard | null) => ({ id: `c${n++}`, front, back, card: c, createdAt: ago(20).toISOString() });

function notebook(): Notebook {
  const nb = emptyNotebook("Photosynthesis");
  nb.guide = "## Light\n- Chlorophyll absorbs light.\n\n## Key terms\n- **Chlorophyll**: the pigment that absorbs light.\n- **Stomata**: pores that let gas in.\n- **Calvin cycle**: builds glucose.\n- **NADPH**: carries electrons to the Calvin cycle.";
  nb.flashcards = [
    card("What does chlorophyll do?", "It absorbs light.", good()),
    card("What are stomata?", "Pores in the leaf.", missed),
    card("The ____ builds glucose.", "Calvin cycle", schedule(null, 3, ago(0.2))),
  ];
  return nb;
}

describe("ideas and how well they are known", () => {
  it("marks each idea from the cards and questions that name it, shakiest first", () => {
    const ideas = ideasOf(notebook(), now);
    const of = (l: string) => ideas.find((i) => i.label === l)?.level;
    expect(of("Chlorophyll")).toBe("known");
    expect(of("Stomata")).toBe("weak");
    expect(of("Calvin cycle")).toBe("learning"); // a fill-in card tests its answer
    expect(of("NADPH")).toBe("new");
    expect(ideas[0].label).toBe("Stomata");
    expect(ideaCounts(notebook(), now)).toEqual({ total: 4, known: 1, learning: 1, weak: 1, fresh: 1 });
    expect(standing(notebook(), now)).toBe("1 of 4 ideas known");
    expect(weakIdeas(notebook(), 6, now)).toEqual(["Stomata"]);
  });

  it("says nothing before anything is tested, and an open mix-up makes an idea shaky", () => {
    const nb = { ...notebook(), flashcards: [] };
    expect(standing(nb, now)).toBe("");
    const mixed: Notebook = { ...nb, myths: [{ id: "m", title: "NADPH = ATP", statement: "NADPH is ATP", correction: "They differ.", conceptIds: [], status: "active", bustCount: 0, card: null, createdAt: now.toISOString() }] };
    expect(ideasOf(mixed, now)[0]).toMatchObject({ label: "NADPH", level: "weak", mixedUp: true });
  });

  it("an idea's name inside a longer word doesn't count", () => {
    const nb = notebook();
    nb.flashcards = [card("What is a stomatalike thing?", "Nothing.", missed)];
    expect(ideasOf(nb, now).find((i) => i.label === "Stomata")?.tested).toBe(0);
  });
});

describe("the note about the student", () => {
  it("is short, and names what is weak, what is known, what was shaky and the exam", () => {
    const recap: Recap = { at: now.toISOString(), from: "talk", learned: [], shaky: ["Why stomata close at night."], cards: [], ask: [], next: "" };
    const nb = { ...addRecap(notebook(), recap), examDate: addDays(dayKey(now), 6) };
    const note = learnerNote(nb, { ...DEFAULT_PROFILE, asked: { compare: 4, example: 1 } }, now);
    expect(note).toContain("Weak: Stomata.");
    expect(note).toContain("Knows well: Chlorophyll.");
    expect(note).toContain("Why stomata close at night");
    expect(note).toContain("Often asks for everyday comparisons.");
    expect(note).toContain("Exam in 6 days.");
    expect(note.length).toBeLessThanOrEqual(900);
    expect(() => TASKS.chat.in.parse({ notes: "", messages: [{ role: "student", text: "hi" }], realAttempts: 0, allowReveal: true, learner: note })).not.toThrow();
  });

  it("learns how they like things explained, unless they chose", () => {
    expect(leaning({ asked: { steps: 2 } })).toBeNull();
    expect(styleFor({ ...DEFAULT_PROFILE, asked: { steps: 3 } })).toBe("steps");
    expect(styleFor({ ...DEFAULT_PROFILE, asked: { steps: 9 }, style: "example" })).toBe("example");
  });

  it("keeps the last eight takeaways", () => {
    let nb = notebook();
    for (let i = 0; i < 12; i++) nb = addRecap(nb, { at: `t${i}`, from: "talk", learned: [], shaky: [], cards: [], ask: [], next: "" });
    expect(nb.recaps?.map((r) => r.at)).toEqual(["t4", "t5", "t6", "t7", "t8", "t9", "t10", "t11"]);
  });

  it("turns the gaps of an explain-back into cards", () => {
    const r = explainRecap({ at: "t", text: "", score: 40, covered: ["Light"], missing: [{ idea: "Stomata", fix: "Stomata let carbon dioxide in." }, { idea: "Night", fix: "Plants respire then." }], incorrect: [{ said: "Plants breathe out oxygen at night.", fix: "They take it in." }], feedback: "", followUp: "" }, "Leaves");
    expect(r.cards).toEqual([
      { front: "True or false, and why: Plants breathe out oxygen at night?", back: "False. They take it in." },
      { front: "____ let carbon dioxide in.", back: "Stomata" },
      { front: 'Leaves: where does "Night" come in?', back: "Plants respire then." },
    ]);
    expect(r.next).toBe("Drill me on Stomata");
  });
});

describe("exam plan", () => {
  const withMaps = (days: number): Notebook => {
    const nb = notebook();
    nb.maps = [
      { id: "a", title: "Light", concepts: [{ id: "1", label: "Chlorophyll", x: 0, y: 0 }], links: [] },
      { id: "b", title: "Gas", concepts: [{ id: "2", label: "Stomata", x: 0, y: 0 }], links: [] },
    ];
    nb.examDate = addDays(dayKey(now), days);
    return nb;
  };

  it("starts with the weakest topic, practises exams on the way, and ends light", () => {
    const nb = withMaps(8);
    expect(topicsByNeed(nb, now).map((t) => t.title)).toEqual(["Gas", "Light"]);
    const plan = examPlan(nb, now);
    expect(plan).toHaveLength(9);
    expect(plan[0].date).toBe(dayKey(now));
    expect(plan[0].steps.map((s) => s.text)).toContain("Drill Gas");
    expect(plan[8].kind).toBe("exam");
    expect(plan[7].kind).toBe("light");
    expect(plan[6].kind).toBe("exam-practice"); // two days before
    expect(plan[1].kind).toBe("exam-practice"); // five days before that
    expect(plan.flatMap((d) => d.steps).some((s) => /Explain Gas from memory/.test(s.text))).toBe(true);
  });

  it("is never longer than two weeks, and empty without an exam ahead", () => {
    expect(examPlan(withMaps(40), now)).toHaveLength(14);
    expect(examPlan(withMaps(-1), now)).toEqual([]);
    expect(examPlan({ ...withMaps(3), examDate: undefined }, now)).toEqual([]);
    expect(examPlan(withMaps(0), now).map((d) => d.kind)).toEqual(["exam"]);
  });

  it("counts what comes due each day, overdue today", () => {
    const nb = notebook();
    const at = (d: number): StoredCard => ({ ...good(), due: new Date(now.getTime() + d * 86_400_000).toISOString() });
    nb.flashcards = [card("a", "b", at(-3)), card("c", "d", at(0.2)), card("e", "f", at(2)), card("g", "h", null), card("i", "j", at(30))];
    expect(dueByDay(nb, 4, now)).toEqual([2, 0, 1, 0]);
  });
});

describe("prompts", () => {
  it("send only the mode in use, and the other way of saying it only when asked", () => {
    expect(chatPrompt({ mode: "drill" })).toMatch(/MODE drill/);
    expect(chatPrompt({ mode: "drill" })).not.toMatch(/MODE (guide|explain|challenge)/);
    expect(chatPrompt({ mode: "challenge" })).toMatch(/never write or rewrite it for them/);
    expect(chatPrompt({ mode: "explain" })).not.toMatch(/DIDN'T LAND/);
    expect(chatPrompt({ mode: "explain", rephrase: "compare" })).toMatch(/where the comparison stops working/);
  });

  it("write notes at the reading level asked for", () => {
    expect(notesPrompt("notes")).not.toMatch(/READING LEVEL/);
    expect(notesPrompt("transcript", undefined, "simple")).toMatch(/aged 11 to 13/);
    expect(notesPrompt("notes", { n: 1, of: 2, before: [] }, "advanced")).toMatch(/graduate/);
  });
});

type Msg = { role: "student" | "lin"; text: string };
const talk = (mode: "drill" | "challenge" | "explain" | "guide", messages: Msg[], extra: Record<string, unknown> = {}) =>
  runMock("chat", TASKS.chat.in.parse({ notes: DEMO_NOTES, messages, mode, realAttempts: 0, allowReveal: false, ...extra })) as Promise<TaskOut<"chat">>;

describe("Drill me (no model)", () => {
  const gapOf = (t: string) => t.match(/"([^"]*___[^"]*)"/)?.[1] ?? "";
  it("asks first, narrows when stuck, pushes for the reason, then moves on", async () => {
    const a = await talk("drill", [{ role: "student", text: "Drill me" }]);
    expect(a.kind).toBe("question");
    const gap = gapOf(a.message);
    expect(gap).toContain("___");
    const said: Msg[] = [{ role: "student", text: "Drill me" }, { role: "lin", text: a.message }];
    const stuck = await talk("drill", [...said, { role: "student", text: "idk" }]);
    expect(stuck.kind).toBe("hint");
    expect(stuck.countsAsAttempt).toBe(false);
    const idea = stuck.assessment.missing;
    const bare = await talk("drill", [...said, { role: "student", text: idea }]);
    expect(bare.kind).toBe("question");
    expect(bare.message).toMatch(/haven't said why/);
    const reasoned = await talk("drill", [...said, { role: "student", text: `${idea}, because that is the part the rest of the process depends on` }]);
    expect(reasoned.kind).toBe("praise");
    expect(gapOf(reasoned.message)).not.toBe(gap); // a different idea
  });

  it("never gives a wrong answer its correction before a reveal is allowed", async () => {
    const a = await talk("drill", [{ role: "student", text: "Drill me" }]);
    const said: Msg[] = [{ role: "student", text: "Drill me" }, { role: "lin", text: a.message }, { role: "student", text: "bananas and tractors" }];
    const wrong = await talk("drill", said);
    expect(wrong.kind).toBe("question");
    expect(wrong.message.toLowerCase()).not.toContain(wrong.assessment.missing.toLowerCase());
    const told = await talk("drill", said, { realAttempts: 2, allowReveal: true });
    expect(told.kind).toBe("reveal");
    expect(told.message).toContain("Next.");
  });

  it("starts from a weak idea when there is one", async () => {
    const a = await talk("drill", [{ role: "student", text: "Drill me" }], { learner: "Weak: Calvin cycle." });
    const b = await talk("drill", [{ role: "student", text: "Drill me" }, { role: "lin", text: a.message }, { role: "student", text: "idk" }], { learner: "Weak: Calvin cycle.", allowReveal: true });
    expect(b.message).toMatch(/Calvin cycle/);
  });
});

describe("Challenge me, and saying it another way (no model)", () => {
  it("asks for the claim, then one question at a time, then sums up", async () => {
    expect((await talk("challenge", [{ role: "student", text: "hi" }])).message).toMatch(/one sentence/);
    const claim: Msg[] = [{ role: "student", text: "Plants make most of their mass from carbon dioxide in the air" }];
    const q = await talk("challenge", claim);
    expect(q.message.trim().endsWith("?")).toBe(true);
    const long = Array.from({ length: 5 }, (_, i): Msg[] => [{ role: "lin", text: `q${i}?` }, { role: "student", text: "because of the evidence I gave" }]).flat();
    expect((await talk("challenge", [...claim, ...long])).kind).toBe("check");
  });
  it("rephrases the last reply without counting it as an attempt", async () => {
    const r = await talk("explain", [{ role: "student", text: "What does chlorophyll do?" }, { role: "lin", text: "Chlorophyll absorbs light energy." }, { role: "student", text: "Say that more simply." }], { rephrase: "simpler" });
    expect(r.message).toMatch(/^In plainer words/);
    expect(r.countsAsAttempt).toBe(false);
  });
});

describe("wrap up (no model)", () => {
  it("makes fill-in cards from the notes that the student doesn't have yet", async () => {
    const messages: Msg[] = [
      { role: "student", text: "How does a plant make glucose?" },
      { role: "lin", text: "In the Calvin cycle the captured energy turns carbon dioxide into glucose." },
      { role: "student", text: "So the Calvin cycle uses the energy to turn carbon dioxide into glucose" },
    ];
    const run = (avoid: string[]) => runMock("recap", TASKS.recap.in.parse({ notes: DEMO_NOTES, messages, avoid })) as Promise<TaskOut<"recap">>;
    const r = await run([]);
    expect(TASKS.recap.out.safeParse(r).success).toBe(true);
    expect(r.learned.length).toBeGreaterThan(0);
    expect(r.cards.length).toBeGreaterThan(0);
    for (const c of r.cards) expect(c.front.match(/____/g)).toHaveLength(1);
    const again = await run([r.cards[0].front]);
    expect(again.cards.map((c) => c.front)).not.toContain(r.cards[0].front);
  });
});

describe("Drill me on a small model", () => {
  const input = (messages: Msg[], extra: Record<string, unknown> = {}) => TASKS.chat.in.parse({ notes: DEMO_NOTES, messages, mode: "drill", realAttempts: 0, allowReveal: false, ...extra });
  const fake = (judge: string) => async (system: string) => (system.startsWith("Compare the STUDENT ANSWER") ? judge : "A plant sits in the dark for a week. What happens to its glucose?");
  const asked: Msg[] = [{ role: "student", text: "Drill me" }, { role: "lin", text: "What happens in the Calvin cycle?" }];

  it("right with a reason moves on; right without one is asked why", async () => {
    const ok = '{"right": "carbon dioxide becomes glucose", "wrong": "none", "missing": "none", "reached": true}';
    const moved = await localChat(input([...asked, { role: "student", text: "carbon dioxide becomes glucose because of the captured energy" }]), fake(ok));
    expect(moved.kind).toBe("praise");
    const why = await localChat(input([...asked, { role: "student", text: "carbon dioxide becomes glucose" }]), fake(ok));
    expect(why.message).toMatch(/haven't said why/);
    expect(why.kind).toBe("question");
  });

  it("wrong is questioned, a guess is named, stuck is narrowed, and only a reveal tells", async () => {
    const bad = '{"right": "none", "wrong": "it makes oxygen", "missing": "glucose", "reached": false}';
    expect((await localChat(input([...asked, { role: "student", text: "it makes oxygen there" }]), fake(bad))).kind).toBe("question");
    expect((await localChat(input([...asked, { role: "student", text: "maybe oxygen" }]), fake(bad))).message).toMatch(/reads like a guess/);
    expect((await localChat(input([...asked, { role: "student", text: "idk" }]), fake(bad))).message).toContain("___");
    expect((await localChat(input([...asked, { role: "student", text: "it makes oxygen there" }], { allowReveal: true }), fake(bad))).kind).toBe("reveal");
  });
});

describe("key terms lead to each other", () => {
  it("links the first mention of another term, whole words only", () => {
    const terms = [{ term: "NADPH" }, { term: "Calvin cycle" }, { term: "ATP" }];
    expect(linkTerms("Carries electrons to the Calvin cycle with ATP. ATPase is not it.", 0, terms)).toEqual([
      { text: "Carries electrons to the " },
      { text: "Calvin cycle", to: 1 },
      { text: " with " },
      { text: "ATP", to: 2 },
      { text: ". ATPase is not it." },
    ]);
    expect(linkTerms("Nothing here.", 0, terms)).toEqual([{ text: "Nothing here." }]);
  });
});

describe("the study profile reaches every task that marks or teaches", () => {
  it("grade, explain, mark and walkthrough keep the learner note and level", () => {
    const extra = { learner: "Mixes up evaporation and condensation.", level: "simple" as const };
    const link = { source: { label: "A" }, target: { label: "B" }, type: "causes" };
    const parsed = [
      TASKS.grade.in.parse({ mode: "link", link, question: "Why?", answer: "x", attempt: 1, mustReveal: false, notes: "n", recentWrong: [], ...extra }),
      TASKS.explain.in.parse({ notes: "n", topic: "t", concepts: [], links: [], explanation: "e", ...extra }),
      TASKS.mark.in.parse({ notes: "n", items: [{ prompt: "p", model: "m", answer: "a" }], ...extra }),
      TASKS.walkthrough.in.parse({ notes: "n", title: "t", concepts: [], links: [{ id: "l", statement: "A causes B" }], ...extra }),
    ];
    for (const p of parsed) expect(p).toMatchObject(extra);
  });
  it("the walkthrough request carries the profile when one is given", async () => {
    const { walkInput } = await import("@/lib/lesson");
    const { demoNotebook } = await import("@/lib/demo");
    const nb = demoNotebook();
    const input = walkInput(nb, nb.maps[0], { ...DEFAULT_PROFILE, level: "advanced" });
    expect(input.level).toBe("advanced");
    expect(typeof input.learner).toBe("string");
  });
});
