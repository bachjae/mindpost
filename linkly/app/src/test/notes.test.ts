// Study notes from any source: reading what a model writes, working out what the student pasted,
// quick questions (choose or type), points, and the practice feed with them in it.
import { describe, expect, it } from "vitest";
import { splitForAi } from "@/lib/ai/client";
import { parseTaskOutput, qualityIssues, usableQuestion } from "@/lib/ai/json";
import { runMock } from "@/lib/ai/mock";
import { runWithModel, type Ask } from "@/lib/ai/pipeline";
import { TASKS } from "@/lib/ai/schemas";
import { buildFeed } from "@/lib/feed";
import { detectSource } from "@/lib/import/detect";
import { addStudyCards, cardKey, emptyNotebook, quizCards, studyCards, studyText } from "@/lib/notebook";
import { maskTerm, pickPop, popQuestions, practiceCounts, recordTerm, sameAnswer, spelledRight, typable } from "@/lib/pop";
import { knownShare, schedule } from "@/lib/srs";
import { cardsFromGuide, guideProblems, guideSource, mergeGuides, missedParts, parseGuide, readGuideText } from "@/lib/studyGuide";
import { recordStudy } from "@/lib/util";
import { cutAtPauses } from "@/lib/voice/file";
import { levelInfo, xpFor, xpForLevel } from "@/lib/xp";
import { DEFAULT_PROFILE } from "@/lib/types";
import { LECTURE, ROUGH_NOTES, TIDY_NOTES } from "@/eval/sources";

const GUIDE = `Title: Cellular Respiration
Subject: Biology

> **In short:** Cells break glucose down in three stages to make ATP. Most ATP comes from the last stage, which needs oxygen.

## Glycolysis
- **Glycolysis** splits one glucose into two **pyruvate** molecules in the cytoplasm.
- It nets 2 ATP and needs no oxygen.

## Electron transport chain
1. NADH drops off electrons.
2. Protons are pumped across the inner membrane.
3. **ATP synthase** makes ATP as protons flow back.

| Stage | ATP |
| --- | --- |
| Glycolysis | 2 |
| Chain | 26-28 |

## Key terms
- **ATP**: the cell's energy currency.
- **Pyruvate**: the three-carbon molecule glycolysis makes.
- **ATP synthase** - the enzyme that makes ATP from the proton gradient.

## Check yourself
Q: Why does glycolysis net only 2 ATP when it makes 4?
A: It spends 2 ATP at the start.

Q: What happens to the chain without oxygen?
A: It backs up and stops, because oxygen is the final electron acceptor.`;

describe("reading a study guide", () => {
  it("takes the title and subject off the top and keeps the rest in shape", () => {
    const out = readGuideText(GUIDE);
    expect(out.title).toBe("Cellular Respiration");
    expect(out.subject).toBe("Biology");
    expect(out.guide.startsWith("> **In short:**")).toBe(true);
    expect(out.guide).not.toMatch(/^Title:/m);
  });

  it("reads the overview, sections, key terms and check questions back", () => {
    const g = parseGuide(readGuideText(GUIDE).guide);
    expect(g.short).toMatch(/^Cells break glucose/);
    expect(g.sections.map((s) => s.heading)).toEqual(["Glycolysis", "Electron transport chain"]);
    expect(g.terms).toEqual([
      { term: "ATP", def: "the cell's energy currency." },
      { term: "Pyruvate", def: "the three-carbon molecule glycolysis makes." },
      { term: "ATP synthase", def: "the enzyme that makes ATP from the proton gradient." },
    ]);
    expect(g.checks).toHaveLength(2);
    expect(g.checks[1]).toEqual({ q: "What happens to the chain without oxygen?", a: "It backs up and stops, because oxygen is the final electron acceptor." });
  });

  it("copes with what small models really write", () => {
    // Thinking out loud, a code fence, "# Title", bold-only headings, "*" bullets, questions as a numbered list.
    const messy = "<think>plan the notes</think>\n```markdown\n# Water Cycle\n\n**In short:** Water moves in a loop.\n\n**Evaporation**\n* The sun heats water.\n• Vapor rises.\n\n### Glossary\n- Evaporation: liquid to vapor.\n\n## Practice Questions\n1. Why does vapor rise?\nAnswer: Warm air is lighter.\n**Q2:** What forms clouds? **A:** Condensation.\n```";
    const out = readGuideText(messy);
    expect(out.title).toBe("Water Cycle");
    const g = parseGuide(out.guide);
    expect(g.short).toBe("Water moves in a loop.");
    expect(g.sections[0].heading).toBe("Evaporation");
    expect(g.sections[0].body).toBe("- The sun heats water.\n- Vapor rises.");
    expect(g.checks).toEqual([
      { q: "Why does vapor rise?", a: "Warm air is lighter." },
      { q: "What forms clouds?", a: "Condensation." },
    ]);
  });

  it("text with no headings is still one section (never thrown away)", () => {
    const g = parseGuide("Just a paragraph of notes with no structure at all.");
    expect(g.sections).toEqual([{ heading: "", body: "Just a paragraph of notes with no structure at all." }]);
  });

  it("makes flashcards from the check questions and key terms with no further AI call", () => {
    const cards = cardsFromGuide(readGuideText(GUIDE).guide);
    expect(cards[0]).toEqual({ front: "Why does glycolysis net only 2 ATP when it makes 4?", back: "It spends 2 ATP at the start." });
    expect(cards.map((c) => c.front)).toContain("ATP synthase");
    expect(cards).toHaveLength(5);
  });

  it("says what is wrong with notes that fall short", () => {
    expect(guideProblems(readGuideText(GUIDE).guide, 400)).toEqual([]);
    expect(guideProblems("Cells make ATP.", 400).join(" ")).toMatch(/headings.*too short/);
  });

  it("joins a long source's parts: same heading carries on, terms and questions pooled once", () => {
    const a = "## Glycolysis\n- Splits glucose.\n\n## Key terms\n- **ATP**: energy currency.\n\n## Check yourself\nQ: Where?\nA: Cytoplasm.";
    const b = "## Glycolysis\n- Nets 2 ATP.\n\n## Krebs cycle\n- Turns twice.\n\n## Key terms\n- **ATP**: energy.\n- **NADH**: electron carrier.";
    const g = parseGuide(mergeGuides([a, b], "Cells make ATP in stages."));
    expect(g.short).toBe("Cells make ATP in stages.");
    expect(g.sections.map((s) => s.heading)).toEqual(["Glycolysis", "Krebs cycle"]);
    expect(g.sections[0].body).toBe("- Splits glucose.\n- Nets 2 ATP.");
    expect(g.terms.map((t) => t.term)).toEqual(["ATP", "NADH"]);
    expect(g.checks).toHaveLength(1);
  });

  it("gives other AI steps the material without the questions already asked", () => {
    const text = guideSource(readGuideText(GUIDE).guide);
    expect(text).toContain("Glycolysis splits one glucose into two pyruvate molecules");
    expect(text).toContain("ATP: the cell's energy currency.");
    expect(text).not.toMatch(/Why does glycolysis net/);
    expect(text).not.toContain("**");
    const nb = { ...emptyNotebook("x"), notes: "raw transcript", guide: readGuideText(GUIDE).guide };
    expect(studyText(nb)).toBe(text);
    expect(studyText({ notes: "raw", guide: undefined })).toBe("raw");
  });
});

describe("working out what was pasted", () => {
  it("tells a topic, flashcards, a recording and notes apart", () => {
    expect(detectSource("").kind).toBe("empty");
    expect(detectSource("How do vaccines work?").kind).toBe("topic");
    expect(detectSource("The French Revolution").kind).toBe("topic");
    const cards = detectSource("mitosis\tcell division\nmeiosis\tmakes gametes\nATP\tenergy currency");
    expect(cards.kind).toBe("cards");
    expect(cards.cards).toHaveLength(3);
    expect(detectSource(LECTURE).kind).toBe("transcript");
    expect(detectSource(ROUGH_NOTES).kind).toBe("notes");
    expect(detectSource(TIDY_NOTES).kind).toBe("notes");
  });

  it("a short sentence that explains something is notes, not a topic", () => {
    expect(detectSource("Evaporation: the sun heats water. Condensation: vapor cools into droplets.").kind).toBe("notes");
  });

  it("a transcript with no breaks is cut after a sentence, never mid-word", () => {
    // No full stops at all: cut at spaces. Joining the parts with a space gives the text back, so no word was split.
    const parts = splitForAi(LECTURE, 1500);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(1500);
    expect(parts.join(" ")).toBe(LECTURE);
    // With sentences, each part ends on one.
    const prose = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} says something about the cell.`).join(" ");
    const cut = splitForAi(prose, 500);
    expect(cut.slice(0, -1).every((p) => p.endsWith("."))).toBe(true);
    expect(cut.join(" ")).toBe(prose);
  });

  it("cuts a recording at its quietest moments into pieces a speech model can take", () => {
    const rate = 1000; // a small "sample rate" keeps the test quick
    const audio = new Float32Array(70 * rate).fill(0.5);
    for (let i = 20 * rate; i < 21 * rate; i++) audio[i] = 0; // a pause at 20s
    const pieces = cutAtPauses(audio, 26, 14, rate);
    expect(pieces.reduce((n, p) => n + p.length, 0)).toBe(audio.length);
    expect(pieces.every((p) => p.length <= 26 * rate)).toBe(true);
    expect(pieces[0].length).toBeGreaterThanOrEqual(20 * rate);
    expect(pieces[0].length).toBeLessThanOrEqual(21 * rate);
  });
});

describe("the notes task on any model", () => {
  const fake = (replies: string[]) => {
    const asks: Ask[] = [];
    return { asks, complete: async (a: Ask) => (asks.push(a), replies.shift() ?? "") };
  };

  it("asks in plain text (no JSON), names the kind of source, and reads the guide back", async () => {
    const m = fake([GUIDE]);
    const out = await runWithModel(m.complete, "notes", { source: LECTURE.split(" ").slice(0, 300).join(" "), kind: "transcript" });
    expect(out.title).toBe("Cellular Respiration");
    expect(parseGuide(out.guide).sections).toHaveLength(2);
    expect(m.asks).toHaveLength(1);
    expect(m.asks[0].schema).toBeUndefined();
    expect(m.asks[0].system).toMatch(/written down by a machine/);
    expect(m.asks[0].system).not.toMatch(/JSON/);
  });

  it("asks again, saying what was wrong, when the notes are a stub; keeps the fuller answer", async () => {
    const m = fake(["Title: Respiration\nCells make ATP.", GUIDE]);
    const out = await runWithModel(m.complete, "notes", { source: LECTURE, kind: "transcript" });
    expect(m.asks).toHaveLength(2);
    expect(m.asks[1].retry?.problem).toMatch(/too short/);
    expect(out.guide).toContain("## Glycolysis");
  });

  it("a part of a long source is told its place and the headings so far", async () => {
    const m = fake(["## Krebs cycle\n- Turns twice per glucose.\n- Makes NADH and FADH2.\n\n## Key terms\n- **NADH**: an electron carrier."]);
    await runWithModel(m.complete, "notes", { source: "the krebs cycle turns twice and makes NADH and FADH2 for each glucose molecule", kind: "transcript", part: { n: 2, of: 3, before: ["Glycolysis"] } });
    expect(m.asks[0].system).toMatch(/part 2 of 3/);
    expect(m.asks[0].system).toMatch(/"Glycolysis"/);
    expect(m.asks[0].system).not.toMatch(/Title: a short title/);
  });

  it("names a finished set from its outline", async () => {
    const m = fake(["Title: Cellular Respiration\nSubject: Biology\nIn short: Cells make ATP in three stages."]);
    const out = await runWithModel(m.complete, "notes", { source: "## Glycolysis\n## Krebs cycle\nKey terms: ATP, NADH", part: { n: 0, of: 3 } });
    expect(out).toEqual({ title: "Cellular Respiration", subject: "Biology", guide: "Cells make ATP in three stages." });
  });

  it("a topic with no notes gets notes in the same shape", async () => {
    const long = GUIDE.replace("## Glycolysis", `## Background\n${"- Cells need a steady supply of energy for every job they do. ".repeat(30)}\n\n## Glycolysis`);
    const m = fake([long]);
    const out = await runWithModel(m.complete, "generate", { topic: "Cellular respiration", level: "course" });
    expect(out.title).toBe("Cellular Respiration");
    expect(parseGuide(out.notes).checks).toHaveLength(2);
    expect(m.asks[0].user).toMatch(/TOPIC: Cellular respiration/);
  });
});

describe("demo notes (no AI connected)", () => {
  it("tidies notes into a guide with key terms, and the cards and quiz that follow are usable", async () => {
    const out = await runMock("notes", TASKS.notes.in.parse({ source: TIDY_NOTES, kind: "notes" }));
    expect(TASKS.notes.out.safeParse(out).success).toBe(true);
    const g = parseGuide(out.guide);
    expect(out.title).toBe("Water Cycle");
    expect(g.sections[0].heading).toBe("Water Cycle");
    expect(g.terms.map((t) => t.term)).toEqual(expect.arrayContaining(["Evaporation", "Condensation", "Precipitation"]));
    expect(g.short).toMatch(/evaporation, condensation/);
    expect(out.guide).toContain("**Evaporation**");
    // What the next steps are given never contains the guide's own labels as "terms".
    const quiz = await runMock("quiz", TASKS.quiz.in.parse({ notes: guideSource(out.guide), title: "Water Cycle", count: 6 }));
    expect(TASKS.quiz.out.safeParse(quiz).success).toBe(true);
    expect(quiz.questions.length).toBeGreaterThanOrEqual(4);
    for (const q of quiz.questions) {
      expect(usableQuestion(q)).toBe(true);
      expect(q.options).not.toContain("In short");
    }
    expect(new Set(quiz.questions.map((q) => q.answer)).size).toBeGreaterThan(1);
  });

  it("drops filler from a recording and splits a long one into sections", async () => {
    const out = await runMock("notes", TASKS.notes.in.parse({ source: LECTURE, kind: "transcript" }));
    expect(out.guide).not.toMatch(/\bum\b/);
    expect(parseGuide(out.guide).sections.length).toBeGreaterThanOrEqual(1);
  });
});

describe("quiz replies from small models", () => {
  it("reads answers given as a letter or as the option's text, and options that carry their letter", () => {
    const text = JSON.stringify({
      quiz: [
        { question: "Where does glycolysis happen?", choices: ["A) Nucleus", "B) Cytoplasm", "C) Matrix", "D) Cristae"], correct_answer: "B", explanation: "Glycolysis is in the cytoplasm." },
        { question: "What is the final electron acceptor?", options: ["Water", "Carbon dioxide", "Oxygen", "NADH"], answer: "Oxygen", why: "Oxygen takes the electrons." },
        { question: "A broken one", options: ["Only one"], answer: 0, why: "" },
      ],
    });
    const out = parseTaskOutput("quiz", text);
    expect(out.questions).toHaveLength(2);
    expect(out.questions[0]).toMatchObject({ options: ["Nucleus", "Cytoplasm", "Matrix", "Cristae"], answer: 1, why: "Glycolysis is in the cytoplasm." });
    expect(out.questions[1].answer).toBe(2);
  });

  it("too few real questions counts as incomplete, so the model is asked again", () => {
    const out = parseTaskOutput("quiz", JSON.stringify({ questions: [{ question: "Q?", options: ["a", "b"], answer: 0, why: "" }] }));
    expect(qualityIssues("quiz", out, { count: 6 }).join(" ")).toMatch(/exactly 4 different/);
  });
});

describe("quick questions", () => {
  it("accepts a typed answer whatever the case, article, plural or small typo; not a different word", () => {
    expect(sameAnswer("  the Mitochondria ", "mitochondria")).toBe(true);
    expect(sameAnswer("mitocondria", "Mitochondria")).toBe(true);
    expect(sameAnswer("ribosome", "Ribosomes")).toBe(true);
    expect(sameAnswer("Calvin cycle", "Calvin cycle (light-independent reactions)")).toBe(true);
    expect(sameAnswer("meiosis", "mitosis")).toBe(false);
    expect(sameAnswer("ADP", "ATP")).toBe(false);
    expect(sameAnswer("", "ATP")).toBe(false);
    expect(sameAnswer("transportation", "Transpiration")).toBe(false);
    expect(sameAnswer("transpiraton", "Transpiration")).toBe(true);
    expect(sameAnswer("photosyntehsis", "Photosynthesis")).toBe(true);
    expect(spelledRight("transpiraton", "Transpiration")).toBe(false);
    expect(spelledRight("the ribosome", "Ribosomes")).toBe(true);
  });

  it("only short terms can be typed, and the term is blanked out of its own meaning", () => {
    expect(typable({ front: "Evaporation", back: "Heat turns water into vapor." })).toBe(true);
    expect(typable({ front: "Why does vapor rise?", back: "Warm air is lighter than cold air." })).toBe(false);
    expect(maskTerm("Evaporation is when water evaporates. Evaporations happen daily.", "Evaporation")).toBe("____ is when water evaporates. ____ happen daily.");
  });

  it("asks what is due first, then new, and avoids what was just asked", () => {
    const nb = emptyNotebook("Bio");
    const past = new Date(Date.now() - 30 * 864e5);
    nb.flashcards = studyCards([{ front: "Evaporation", back: "Heat turns water into vapor." }]);
    nb.quiz = quizCards([
      { question: "New?", options: ["a", "b", "c", "d"], answer: 1, why: "" },
      { question: "Due?", options: ["a", "b", "c", "d"], answer: 2, why: "" },
    ]);
    nb.quiz[1].card = schedule(null, 3, past);
    const all = popQuestions([nb]);
    expect(all[0]).toMatchObject({ kind: "choice", question: "Due?" });
    expect(all.map((q) => q.kind).sort()).toEqual(["choice", "choice", "type"]);
    const first = pickPop([nb], () => 0)!;
    const second = pickPop([nb], () => 0, new Set([first.key]))!;
    expect(second.key).not.toBe(first.key);
    expect(pickPop([emptyNotebook("empty")])).toBeNull();
  });

  it("a review round: due first, a term asked once, kinds taking turns, new ones capped while older can fill", async () => {
    const { reviewSet } = await import("@/lib/pop");
    const nb = emptyNotebook("Bio");
    const past = new Date(Date.now() - 30 * 864e5);
    const terms = ["Evaporation", "Condensation", "Precipitation", "Runoff", "Infiltration"];
    nb.flashcards = studyCards(terms.map((t) => ({ front: t, back: `${t} is one stage of the water cycle.` })));
    nb.quiz = quizCards([
      ...terms.map((t) => ({ question: `What does “${t}” mean?`, options: ["a", "b", "c", "d"], answer: 0, why: "" })),
      { question: "Why does rain fall?", options: ["a", "b", "c", "d"], answer: 0, why: "" },
    ]);
    nb.quiz[5].card = schedule(null, 3, past); // due
    nb.flashcards[4].card = schedule(null, 3, new Date()); // seen, not due
    const set = reviewSet([nb], 12);
    expect(set[0]).toMatchObject({ kind: "choice", question: "Why does rain fall?" });
    // 5 terms + 1 why question: each term once, whichever way it is asked.
    expect(set).toHaveLength(6);
    const kinds = set.map((q) => q.kind);
    expect(kinds.slice(0, 2).sort()).toEqual(["choice", "type"]);
    const small = reviewSet([nb], 4, new Date(), 2);
    expect(small.filter((q) => q.fresh)).toHaveLength(2);
    expect(reviewSet([emptyNotebook("empty")])).toEqual([]);
  });

  it("a round doesn't ask which term a meaning is, then ask to type that same term", async () => {
    const { reviewSet } = await import("@/lib/pop");
    const nb = emptyNotebook("Water");
    const terms = ["Evaporation", "Condensation", "Precipitation", "Runoff"];
    nb.flashcards = studyCards(terms.map((t) => ({ front: t, back: `${t} is one stage of the water cycle.` })));
    nb.quiz = quizCards(terms.map((t, i) => ({ question: `Which term means “stage ${i}”?`, options: terms, answer: i, why: "" })));
    const set = reviewSet([nb], 12);
    expect(set).toHaveLength(4);
    expect(new Set(set.map((q) => (q.kind === "type" ? q.answer : q.options[q.answer]))).size).toBe(4);
  });
});

describe("cards, counts and points", () => {
  it("'What is X?', 'Define X' and 'X' are one card", () => {
    expect(cardKey("What is evaporation?")).toBe(cardKey("Evaporation"));
    expect(cardKey("Define the Calvin cycle.")).toBe("calvin cycle");
    const nb = addStudyCards({ ...emptyNotebook("x"), flashcards: studyCards([{ front: "Evaporation", back: "a" }]) }, [
      { front: "What is evaporation?", back: "dup" },
      { front: "Why does vapor rise?", back: "new" },
    ]);
    expect(nb.flashcards?.map((c) => c.front)).toEqual(["Evaporation", "Why does vapor rise?"]);
  });

  it("counts everything waiting, with new material capped per notebook, and how much is known", () => {
    const nb = emptyNotebook("Bio");
    nb.flashcards = studyCards(Array.from({ length: 30 }, (_, i) => ({ front: `Term ${i}`, back: "meaning of it" })), 80);
    nb.quiz = quizCards([{ question: "Q?", options: ["a", "b", "c", "d"], answer: 0, why: "" }]);
    const c = practiceCounts([nb], { dailyNew: 10 });
    expect(c).toEqual({ due: 0, fresh: 10, waiting: 10 });
    expect(knownShare(nb)).toBe(0);
    nb.quiz[0].card = schedule(null, 4);
    expect(knownShare(nb)).toBeGreaterThan(0);
  });

  it("counts a term asked two ways once, and answering it clears both", () => {
    const nb = emptyNotebook("Water");
    nb.flashcards = studyCards([{ front: "Evaporation", back: "water turns into vapor in the sun" }], 80);
    nb.quiz = quizCards([{ question: "What does “Evaporation” mean?", options: ["water turns into vapor", "b", "c", "d"], answer: 0, why: "" }]);
    expect(practiceCounts([nb])).toEqual({ due: 0, fresh: 1, waiting: 1 });
    const after = recordTerm(nb, { kind: "choice", id: nb.quiz[0].id }, 3);
    expect(after.quiz![0].card).not.toBeNull();
    expect(after.flashcards![0].card).not.toBeNull();
    expect(practiceCounts([after as typeof nb]).waiting).toBe(0);
  });

  it("a finished round lowers the count: new terms met today use up the day's allowance", () => {
    const nb = emptyNotebook("Water");
    nb.flashcards = studyCards([
      ...Array.from({ length: 14 }, (_, i) => ({ front: `Term ${i}`, back: "meaning of it here" })),
      { front: "Why does vapor rise?", back: "warm air is lighter" },
    ], 80);
    const now = new Date(2026, 11, 5, 12);
    expect(practiceCounts([nb], undefined, now).waiting).toBe(10);
    let after = nb;
    for (const c of nb.flashcards!.slice(0, 6)) after = recordTerm(after, { kind: "type", id: c.id }, 4, now);
    // 6 met today (rated Easy, so not due again yet): 4 new left today, not 10.
    expect(practiceCounts([after], undefined, new Date(now.getTime() + 60_000))).toEqual({ due: 0, fresh: 4, waiting: 4 });
    // Next day the allowance is back.
    expect(practiceCounts([after], undefined, new Date(2026, 11, 6, 9)).fresh).toBe(8);
  });

  it("every answer earns points, right ones more, and levels get further apart", () => {
    expect(xpFor(false)).toBe(2);
    expect(xpFor(true)).toBe(10);
    expect(xpFor(true, 4)).toBe(13);
    expect(xpFor(true, 40)).toBe(15);
    expect([1, 2, 3, 5].map(xpForLevel)).toEqual([0, 60, 180, 600]);
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, need: 60 });
    expect(levelInfo(200)).toMatchObject({ level: 3, into: 20, need: 180 });
    const p = recordStudy(recordStudy(DEFAULT_PROFILE, { reviews: 1, correct: 1 }, "2026-03-01"), { reviews: 1, correct: 0, xp: 3 }, "2026-03-01");
    expect(p.xp).toBe(15);
    expect(p.days["2026-03-01"].xp).toBe(15);
  });
});

describe("practice with quiz questions and typed answers", () => {
  it("leads with new quiz questions and cards in turn, and types a known term from its meaning", () => {
    const nb = emptyNotebook("Bio");
    nb.flashcards = studyCards([
      { front: "Evaporation", back: "Heat turns water into vapor." },
      { front: "Condensation", back: "Vapor cools into droplets." },
    ]);
    nb.quiz = quizCards([{ question: "Q1?", options: ["a", "b", "c", "d"], answer: 3, why: "because" }]);
    const first = buildFeed([nb], { dailyNew: 10 }, { seed: 5, count: 3, offset: 0, seen: new Set() });
    expect(first.map((c) => c.kind)).toEqual(["quick", "card", "card"]);
    expect(first[0]).toMatchObject({ kind: "quick", q: { kind: "choice", fresh: true } });
    if (first[0].kind === "quick" && first[0].q.kind === "choice") expect(first[0].q.options[first[0].q.answer]).toBe("d");
    // Once the terms have been met, some come back as "type the term".
    const known = { ...nb, flashcards: nb.flashcards.map((c) => ({ ...c, card: schedule(null, 3) })), quiz: [] };
    const later = buildFeed([known], { dailyNew: 10 }, { seed: 9, count: 30, offset: 0, seen: new Set() });
    const typed = later.find((c) => c.kind === "quick" && c.q.kind === "type");
    expect(typed).toBeDefined();
    if (typed?.kind === "quick" && typed.q.kind === "type") expect(["Evaporation", "Condensation"]).toContain(typed.q.answer);
  });
});

describe("notes that fall short are repaired or asked for again", () => {
  it("a heading copied from the instructions is replaced by the section's first key term", () => {
    const g = parseGuide("## A heading for the first topic\n- **Glycolysis** splits glucose.\n\n## Topic 2\n- The Krebs cycle turns twice.\n\n## Glycolysis in detail\n- More.");
    expect(g.sections.map((s) => s.heading)).toEqual(["Glycolysis", "The Krebs cycle turns", "Glycolysis in detail"]);
  });

  it("notes that copy the instructions' example are refused", () => {
    expect(guideProblems("## Setting up\n- Zentro is won by linking three towers.\n- More.", 20).join(" ")).toMatch(/made-up game/);
  });

  it("finds the stretch of a source the notes left out", () => {
    const covered = "> **In short:** Cells make ATP from glucose.\n\n## Glycolysis\n- Glycolysis splits glucose into two pyruvate in the cytoplasm and nets two ATP and two NADH.\n\n## Krebs cycle\n- In the mitochondria matrix pyruvate becomes acetyl CoA; the citric acid cycle turns twice per glucose making NADH, FADH2 and carbon dioxide.\n\n## Electron transport chain\n- On the inner membrane (cristae) electrons from the carriers are passed down proteins that pump protons (hydrogen ions) into the intermembrane space; the gradient drives ATP synthase like a turbine (chemiosmosis), making most of the ATP, about twenty six to twenty eight. Oxygen is the final electron acceptor and forms water; adenosine triphosphate is the energy currency; the overall equation gives carbon dioxide, water and energy, around thirty to thirty two ATP per glucose (older textbooks say thirty six or thirty eight).";
    const missed = missedParts(LECTURE, covered);
    expect(missed.length).toBeGreaterThanOrEqual(1);
    expect(missed.join(" ")).toMatch(/fermentation/);
    expect(missed.join(" ")).not.toMatch(/glycolysis happens in the cytoplasm/);
    // Notes that cover everything leave nothing to add.
    expect(missedParts(LECTURE, `${covered}\n\n## Fermentation\n- Without oxygen the chain backs up and stops, so the cell does fermentation. In muscles lactic acid fermentation turns pyruvate into lactate; in yeast alcoholic fermentation makes ethanol. It makes no more ATP: its job is to regenerate NAD plus so glycolysis can keep going, which is why anaerobic is far less efficient, two ATP versus about thirty. Homework is due Friday; next week is the midterm review; good morning everyone, let's get started: last time we finished photosynthesis and today cellular respiration, kind of the reverse.`)).toEqual([]);
  });

  it("writes up what was left out and joins it on", async () => {
    const { guideWith } = await import("@/lib/ai/client");
    const first = "Title: Cellular Respiration\nSubject: Biology\n\n> **In short:** Cells make ATP from glucose in stages.\n\n## Glycolysis\n- Glycolysis splits glucose into two pyruvate in the cytoplasm, netting two ATP and two NADH; the mitochondria matrix runs the krebs citric acid cycle twice per glucose making acetyl CoA, NADH, FADH2 and carbon dioxide; on the inner membrane cristae the electron transport chain proteins pump protons hydrogen ions into the intermembrane space, the gradient drives ATP synthase turbine chemiosmosis making most ATP about twenty six to twenty eight; oxygen final electron acceptor forms water; adenosine triphosphate energy currency; overall equation carbon dioxide water energy thirty to thirty two per glucose, older textbooks thirty six thirty eight.";
    const asks: { part?: { n: number; of: number }; want?: string }[] = [];
    const out = await guideWith(
      async (input) => {
        asks.push(input);
        if (input.want === "terms") return { title: "", subject: "", guide: "## Key terms\n- **ATP**: the cell's energy currency.\n- **Pyruvate**: what glycolysis makes." };
        if (input.part) return { title: "", subject: "", guide: "## Fermentation\n- Without oxygen, **fermentation** regenerates NAD+ so glycolysis can keep going.\n\n## Key terms\n- **Fermentation**: making NAD+ again without oxygen." };
        return readGuideText(first);
      },
      LECTURE,
      "transcript",
      "",
      60_000,
    );
    // One request for the notes, one for each stretch left out (told it is a later part of the same source),
    // and one for the key terms the notes came back without. They already had a title, subject and overview.
    expect(asks[0].part).toBeUndefined();
    expect(asks[1].part).toMatchObject({ n: 2, of: 2 });
    expect(asks.filter((x) => x.want === "terms")).toHaveLength(1);
    expect(asks.some((x) => x.part?.n === 0)).toBe(false);
    const g = parseGuide(out.guide);
    expect(out.title).toBe("Cellular Respiration");
    expect(g.short).toMatch(/Cells make ATP/);
    expect(g.sections.map((s) => s.heading).sort()).toEqual(["Fermentation", "Glycolysis"]);
    expect(g.terms.map((t) => t.term)).toEqual(["Fermentation", "ATP", "Pyruvate"]);
  });
});

describe("questions asked twice in other words", () => {
  it("are kept once when parts are joined", async () => {
    const { questionKey } = await import("@/lib/studyGuide");
    expect(questionKey("How many ATP are produced in glycolysis?")).toBe(questionKey("How many ATP are produced during glycolysis?"));
    expect(questionKey("What is the role of fermentation?")).not.toBe(questionKey("What is the role of glycolysis?"));
    const g = parseGuide(mergeGuides(["## A\n- x\n\n## Check yourself\nQ: How many ATP are produced in glycolysis?\nA: 2 ATP", "## B\n- y\n\n## Check yourself\nQ: How many ATP are produced during glycolysis?\nA: Two.\n\nQ: Where does it happen?\nA: The cytoplasm."]));
    expect(g.checks.map((c) => c.q)).toEqual(["How many ATP are produced in glycolysis?", "Where does it happen?"]);
  });
});

describe("quiz options", () => {
  it("are dealt out again so the right answer isn't always first, and the answer follows its option", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ question: `Question number ${i}?`, options: ["right", "wrong a", "wrong b", "wrong c"], answer: 0, why: "" }));
    const made = quizCards(list);
    expect(made.every((q) => q.options[q.answer] === "right")).toBe(true);
    expect(new Set(made.map((q) => q.answer)).size).toBeGreaterThanOrEqual(3);
    // The same question is dealt the same way every time.
    expect(quizCards(list).map((q) => q.answer)).toEqual(made.map((q) => q.answer));
  });
});

describe("a lecture with no AI connected", () => {
  it("is titled by its subject, loses the class chatter, and its questions are about the subject", async () => {
    const out = await runMock("notes", TASKS.notes.in.parse({ source: LECTURE, kind: "transcript" }));
    expect(out.title).toBe("Cellular Respiration");
    expect(out.guide).not.toMatch(/homework|good morning|midterm|any questions/i);
    const g = parseGuide(out.guide);
    expect(g.terms.map((t) => t.term.toLowerCase())).not.toContain("the second stage");
    expect(g.sections.flatMap((s) => s.body.split("\n")).every((l) => l.split(/\s+/).length <= 60)).toBe(true);
    const quiz = await runMock("quiz", TASKS.quiz.in.parse({ notes: guideSource(out.guide), title: out.title, count: 6 }));
    for (const q of quiz.questions) {
      expect(q.question.split(/\s+/).length).toBeLessThanOrEqual(45);
      expect(q.question).not.toMatch(/Good ____|everyone/);
    }
  });

  it("is split where the speaker moves on (\"the second stage is ...\"), each part named after what it is about", async () => {
    const out = await runMock("notes", TASKS.notes.in.parse({ source: LECTURE, kind: "transcript" }));
    const g = parseGuide(out.guide);
    const heads = g.sections.map((s) => s.heading.toLowerCase());
    expect(heads).toEqual(expect.arrayContaining(["glycolysis", "krebs cycle", "electron transport chain", "without oxygen"]));
    expect(heads.indexOf("glycolysis")).toBeLessThan(heads.indexOf("krebs cycle"));
    // Things the speaker names ("an enzyme called ATP synthase", "that process is called chemiosmosis") are key terms.
    const terms = g.terms.map((t) => t.term.toLowerCase());
    expect(terms).toEqual(expect.arrayContaining(["atp synthase", "chemiosmosis", "citric acid cycle"]));
    expect(terms).not.toContain("the modern number");
    // Enough of them for the questions that can't be wrong.
    const { termQuestions } = await import("@/lib/pop");
    const sure = termQuestions(g.terms);
    expect(sure.length).toBeGreaterThanOrEqual(4);
    // A term's short name doesn't give its own answer away ("ATP (adenosine triphosphate)": "ATP" is hidden too).
    const atp = sure.find((q) => q.question.includes("“ATP ("));
    expect(atp?.options[0]).toMatch(/^a molecule/i);
    expect(atp?.options[0]).not.toMatch(/\bATP\b/);
    const quiz = await runMock("quiz", TASKS.quiz.in.parse({ notes: guideSource(out.guide), title: out.title, count: 8 }));
    for (const q of quiz.questions) {
      const right = q.options[q.answer].replace(/\s*\(.*\)$/, "");
      expect(q.question.toLowerCase()).not.toContain(`"${right.toLowerCase()}`);
      expect(q.question).not.toMatch(new RegExp(`\\b${right}\\b`, "i"));
    }
  });
});

describe("rough notes with no AI connected", () => {
  it("keep their blocks as sections named after what they define; the title line is not a term", async () => {
    const out = await runMock("notes", TASKS.notes.in.parse({ source: ROUGH_NOTES, kind: "notes" }));
    const g = parseGuide(out.guide);
    expect(out.title).toBe("Econ ch 4 - supply & demand");
    expect(g.sections.map((s) => s.heading).slice(0, 3)).toEqual(["Demand", "Supply", "Equilibrium"]);
    const terms = g.terms.map((t) => t.term);
    expect(terms).toEqual(expect.arrayContaining(["Demand", "Supply", "Equilibrium", "Substitutes"]));
    expect(terms).not.toContain("Econ ch 4");
  });
});

describe("questions that can't be wrong, and a lesson through the notes", () => {
  const guide = readGuideText(`Title: Cellular Respiration
Subject: Biology

> **In short:** Cells make ATP from glucose in three stages.

## Glycolysis
- **Glycolysis** splits glucose into two **pyruvate** molecules in the cytoplasm and nets 2 ATP.

## Krebs cycle
- The **Krebs cycle** runs in the mitochondrial matrix and loads electrons onto **NADH**.

## Electron transport chain
- **ATP synthase** makes most of the ATP as protons flow back across the inner membrane.

## Key terms
- **Glycolysis**: splitting glucose into two pyruvate molecules in the cytoplasm.
- **Pyruvate**: the three-carbon molecule that glycolysis makes from glucose.
- **Krebs cycle**: the cycle in the mitochondrial matrix that loads electrons onto NADH.
- **NADH**: an electron carrier loaded in the Krebs cycle.
- **ATP synthase**: the enzyme that makes ATP as protons flow back across the inner membrane.`).guide;

  it("asks what each key term means, with the other terms' meanings as the wrong answers", async () => {
    const { termQuestions } = await import("@/lib/pop");
    const qs = termQuestions(parseGuide(guide).terms);
    expect(qs).toHaveLength(5);
    for (const q of qs) {
      expect(usableQuestion(q)).toBe(true);
      expect(q.options).toHaveLength(4);
      expect(q.answer).toBe(0);
    }
    expect(qs[0].question).toBe("What does “Glycolysis” mean?");
    // The term is blanked out of its own meaning, so the right option can't be spotted by its name.
    expect(qs[2].options[0]).not.toMatch(/krebs/i);
    expect(qs[2].why).toMatch(/^Krebs cycle: /);
    // Fewer than four terms: not enough wrong answers to choose from.
    expect(termQuestions(parseGuide(guide).terms.slice(0, 3))).toEqual([]);
  });

  it("reads a section, then asks the questions that are about that section", async () => {
    const { lessonPlan, lessonLength } = await import("@/lib/lessonPlan");
    const { termQuestions } = await import("@/lib/pop");
    const nb = { ...emptyNotebook("Cellular Respiration"), guide };
    nb.flashcards = studyCards(cardsFromGuide(guide));
    nb.quiz = quizCards([...termQuestions(parseGuide(guide).terms), { question: "Why do we breathe oxygen?", options: ["It accepts electrons", "It makes glucose", "It is a carrier", "It splits pyruvate"], answer: 0, why: "Oxygen is the final electron acceptor." }]);
    const steps = lessonPlan(nb);
    expect(steps.map((s) => s.heading)).toEqual(["Glycolysis", "Krebs cycle", "Electron transport chain", "Putting it together"]);
    const about = (i: number) => steps[i].questions.map((q) => (q.kind === "choice" ? q.question : q.answer)).join(" | ");
    expect(about(0)).toMatch(/Glycolysis|Pyruvate/);
    expect(about(1)).toMatch(/Krebs cycle|NADH/);
    expect(about(2)).toMatch(/ATP synthase/);
    expect(about(0)).not.toMatch(/ATP synthase|Krebs/);
    // A question no section answers is kept for the end, and nothing is asked twice.
    expect(about(3)).toMatch(/Why do we breathe oxygen/);
    const keys = steps.flatMap((s) => s.questions.map((q) => q.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(steps.every((s) => s.questions.length <= 5)).toBe(true);
    expect(lessonLength(steps)).toBe(keys.length);
    expect(lessonPlan({ ...nb, guide: undefined })).toEqual([]);
  });
});

describe("badges", () => {
  it("are worked out from the saved numbers: none at the start, earned as they are reached", async () => {
    const { badges } = await import("@/lib/badges");
    const start = badges(DEFAULT_PROFILE, []);
    expect(start.every((b) => !b.earned)).toBe(true);
    expect(start.find((b) => b.id === "first-notes")?.progress).toBe(0);
    const nb = emptyNotebook("Bio");
    nb.quiz = quizCards([{ question: "Q?", options: ["a", "b", "c", "d"], answer: 0, why: "" }]);
    nb.quiz[0].card = { ...schedule(null, 4), stability: 40 };
    let p = DEFAULT_PROFILE;
    for (const day of ["2026-03-01", "2026-03-02", "2026-03-03"]) p = recordStudy(p, { reviews: 20, correct: 19 }, day);
    const got = Object.fromEntries(badges(p, [nb]).map((b) => [b.id, b.earned]));
    expect(got).toMatchObject({ "first-notes": true, ten: true, hundred: false, sharp: true, "streak-3": true, "streak-7": false, "level-3": true, known: true, collector: false });
    const hundred = badges(p, [nb]).find((b) => b.id === "hundred")!;
    expect(hundred.progress).toBeCloseTo(0.6);
  });
});

describe("headings copied from the instructions' example", () => {
  it("are known for what they are (kept in step with the prompt) and replaced", async () => {
    const { notesPrompt } = await import("@/lib/ai/prompts");
    const { EXAMPLE_HEADINGS } = await import("@/lib/studyGuide");
    const inPrompt = [...notesPrompt("notes").matchAll(/^## (.+)$/gm)].map((m) => m[1]).filter((h) => !/^(Key terms|Check yourself)$/.test(h));
    expect(inPrompt.sort()).toEqual([...EXAMPLE_HEADINGS].sort());
    const g = parseGuide("## Setting up the board\n- **Glucose** is a six-carbon molecule.\n\n## Example\n- **Overall equation**: glucose + oxygen gives carbon dioxide + water.\n\n## Taking a turn\n1. **Acetyl CoA** enters the Krebs cycle.");
    expect(g.sections.map((s) => s.heading)).toEqual(["Glucose", "Overall equation", "Acetyl CoA"]);
  });
});

describe("repairs for what bigger models let through (seen from Phi-3 on the lecture)", () => {
  const PHI = [
    "> **In short:** Good morning, everyone. Today, we will discuss cellular respiration.",
    "",
    "## Glycolysis",
    "- Glycolysis is the first stage and occurs in the cytoplasm. It does not require oxygen.",
    "- Remember the midterm review is next week.",
    "",
    "## Krebs Cycle (Citric Acid Cycle)",
    "- The Krebs cycle occurs in the mitochondrial matrix and turns twice per glucose.",
    "",
    "## Homework",
    "- The homework is due on Friday, not Thursday.",
    "",
    "## Key terms",
    "- **Glycolysis**: Splitting glucose into two pyruvate.",
    "- **Krebs Cycle**: Reactions in the mitochondrial matrix.",
    "- **Glucose**: A six-carbon sugar.",
  ].join("\n");

  it("drops the greeting overview, logistics sections and chatter bullets, keeps the facts", async () => {
    const { dropChatter } = await import("@/lib/studyGuide");
    const g = parseGuide(dropChatter(PHI));
    expect(g.short).toBe("");
    expect(g.sections.map((s) => s.heading)).toEqual(["Glycolysis", "Krebs Cycle (Citric Acid Cycle)"]);
    expect(g.sections[0].body).not.toMatch(/midterm/);
    expect(g.sections[0].body).toMatch(/cytoplasm/);
    expect(g.terms).toHaveLength(3);
  });

  it("takes chatter sentences out of a long bullet and keeps the facts around them", async () => {
    const { dropChatter } = await import("@/lib/studyGuide");
    const g = parseGuide(
      dropChatter("## Introduction\n- Good morning, everyone. Cellular respiration is how cells get energy from glucose, the reverse of photosynthesis in many ways. Please note that your homework is due by Friday.\n\n## Glycolysis\n1. Happens in the cytoplasm.\n2. Any **questions**?"),
    );
    // Marked up or not (seen from Qwen 3: "11. Any **questions**?").
    expect(g.sections[0].body).toBe("1. Happens in the cytoplasm.");
    // (An opening "Introduction" section is read as the overview.)
    expect(g.short).toBe("Cellular respiration is how cells get energy from glucose, the reverse of photosynthesis in many ways.");
  });

  it("a reply that wrote the notes twice keeps the fuller go; 'Main Point:' is not part of the overview", () => {
    const short = "## Glycolysis\n- In the cytoplasm.\n\n## Krebs cycle\n- In the matrix.";
    const full = "## Glycolysis\n- In the cytoplasm, no oxygen needed.\n- Net 2 ATP.\n\n## Krebs cycle\n- In the matrix.\n- Turns twice per glucose.\n\n## Key terms\n- **Glycolysis**: splitting glucose.";
    const { guide } = readGuideText(`> **In short:** Main Point: Cells get energy from glucose in three stages.\n\n---\n\n${short}\n\n---\n\n${full}`);
    const g = parseGuide(guide);
    expect(g.short).toBe("Cells get energy from glucose in three stages.");
    expect(g.sections.map((s) => s.heading)).toEqual(["Glycolysis", "Krebs cycle"]);
    expect(g.sections[0].body).toContain("Net 2 ATP");
    expect(g.terms).toHaveLength(1);
    // A rule between different parts of one set of notes loses nothing.
    expect(parseGuide(readGuideText("## A\n- one fact here.\n\n---\n\n## B\n- another fact.").guide).sections).toHaveLength(2);
  });

  it("marks each key term once, where it is first used, longest name first", async () => {
    const { markTerms } = await import("@/lib/studyGuide");
    const g = parseGuide(markTerms(PHI));
    expect(g.sections[0].body).toMatch(/^- \*\*Glycolysis\*\* is the first stage/);
    expect(g.sections[1].body).toMatch(/The \*\*Krebs cycle\*\* occurs/);
    expect(g.sections[1].body).toMatch(/per \*\*glucose\*\*\./);
    const all = g.sections.map((s) => s.body).join("\n");
    expect(all.match(/\*\*Glycolysis\*\*/g)).toHaveLength(1);
    // Running it twice changes nothing.
    expect(markTerms(markTerms(PHI))).toBe(markTerms(PHI));
  });

  it("fills Check yourself from question flashcards only when the notes have fewer than two", async () => {
    const { withChecks } = await import("@/lib/studyGuide");
    const cards = [
      { front: "Where does glycolysis happen?", back: "In the cytoplasm." },
      { front: "Krebs cycle", back: "Not a question, so not a check." },
      { front: "How many times does the Krebs cycle turn per glucose?", back: "Twice." },
    ];
    const g = parseGuide(withChecks(PHI, cards));
    expect(g.checks.map((c) => c.q)).toEqual(["Where does glycolysis happen?", "How many times does the Krebs cycle turn per glucose?"]);
    const full = withChecks(PHI, cards);
    expect(withChecks(full, [{ front: "Another one?", back: "Yes." }])).toBe(full);
  });
});
