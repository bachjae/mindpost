import { describe, expect, it } from "vitest";
import { schedule, retrievability, isDue, linkMastery, linkLevel, ratingFromAttempt, rescueQueue, deepQueue, conceptMastery, LIT_THRESHOLD } from "@/lib/srs";
import { recordStudy, currentStreak, addDays, dayKey, isLowEffort, weekStats } from "@/lib/util";
import { applyLinkReview, applyMythReview, addMyth, newLink, notebookFromFlashcards, shareableCopy, copyAsNew, mapsFromExtract } from "@/lib/notebook";
import { demoNotebook } from "@/lib/demo";
import { runMock } from "@/lib/ai/mock";
import { TASKS } from "@/lib/ai/schemas";
import { DEFAULT_PROFILE, whyQuestion, type Notebook } from "@/lib/types";

function withLink(nb: Notebook): { nb: Notebook; linkId: string } {
  const link = newLink("c_sun", "c_glu", "leads_to");
  const m = nb.maps[0];
  return { nb: { ...nb, maps: [{ ...m, links: [link] }] }, linkId: link.id };
}

describe("spaced repetition", () => {
  it("schedules a new card into the future and tracks retrievability", () => {
    const now = new Date("2026-01-01T10:00:00Z");
    const card = schedule(null, 3, now);
    expect(new Date(card.due).getTime()).toBeGreaterThan(now.getTime());
    expect(retrievability(card, now)).toBeGreaterThan(0.95);
    expect(isDue(card, now)).toBe(false);
    const later = new Date(now.getTime() + 60 * 86_400_000);
    expect(isDue(card, later)).toBe(true);
    expect(retrievability(card, later)).toBeLessThan(retrievability(card, now));
  });

  it("maps the tutor exchange to ratings", () => {
    expect(ratingFromAttempt({ hintsUsed: 0, revealed: false })).toBe(3);
    expect(ratingFromAttempt({ hintsUsed: 0, revealed: false, excellent: true })).toBe(4);
    expect(ratingFromAttempt({ hintsUsed: 2, revealed: false })).toBe(2);
    expect(ratingFromAttempt({ hintsUsed: 2, revealed: true })).toBe(1);
  });

  it("lights stars after a good review and marks failed links weak", () => {
    const { nb, linkId } = withLink(demoNotebook());
    const good = applyLinkReview(nb, "m_demo", linkId, { rating: 3, hintsUsed: 0, revealed: false });
    expect(good.starsLit).toBe(2);
    const map = good.nb.maps[0];
    expect(conceptMastery(map, "c_sun")).toBeGreaterThanOrEqual(LIT_THRESHOLD);
    expect(linkLevel(map.links[0])).toBe("learning");
    const bad = applyLinkReview(nb, "m_demo", linkId, { rating: 1, hintsUsed: 2, revealed: true });
    expect(linkLevel(bad.nb.maps[0].links[0])).toBe("weak");
    expect(linkMastery(bad.nb.maps[0].links[0])).toBeLessThan(linkMastery(map.links[0]));
  });

  it("builds rescue and deep queues", () => {
    const { nb, linkId } = withLink(demoNotebook());
    expect(rescueQueue([nb])).toHaveLength(0);
    const deep = deepQueue([nb]);
    expect(deep.some((i) => i.kind === "link" && i.linkId === linkId)).toBe(true);
    expect(deep.some((i) => i.kind === "connect")).toBe(true);
    const reviewed = applyLinkReview(nb, "m_demo", linkId, { rating: 3, hintsUsed: 0, revealed: false }).nb;
    const future = new Date(Date.now() + 90 * 86_400_000);
    expect(rescueQueue([reviewed], future)).toHaveLength(1);
  });
});

describe("streaks", () => {
  it("counts consecutive days and resets after a gap", () => {
    const d1 = "2026-03-01";
    let p = recordStudy(DEFAULT_PROFILE, { reviews: 1 }, d1);
    expect(p.streak).toBe(1);
    p = recordStudy(p, { reviews: 1 }, d1);
    expect(p.streak).toBe(1);
    p = recordStudy(p, { reviews: 1 }, addDays(d1, 1));
    expect(p.streak).toBe(2);
    expect(currentStreak(p, addDays(d1, 2))).toBe(2);
    expect(currentStreak(p, addDays(d1, 3))).toBe(0);
    p = recordStudy(p, { reviews: 1 }, addDays(d1, 5));
    expect(p.streak).toBe(1);
    expect(p.longestStreak).toBe(2);
  });

  it("summarizes the last 7 days", () => {
    const today = dayKey();
    const p = recordStudy(DEFAULT_PROFILE, { reviews: 3, starsLit: 2 }, today);
    const w = weekStats(p, today);
    expect(w.reviews).toBe(3);
    expect(w.starsLit).toBe(2);
    expect(w.dots).toHaveLength(7);
    expect(w.dots[6].active).toBe(true);
  });

  it("detects low-effort answers", () => {
    for (const a of ["idk", "I don't know", "no idea", "?", "pass", ""]) expect(isLowEffort(a)).toBe(true);
    expect(isLowEffort("because light gives energy")).toBe(false);
  });
});

describe("myths", () => {
  it("dedupes myths and needs two correct days to bust", () => {
    const nb = demoNotebook();
    const added = addMyth(nb, { title: "Plants eat soil", statement: "Plants get food from soil", correction: "They make glucose." }, ["c_glu"]);
    expect(added).not.toBeNull();
    expect(addMyth(added!.nb, { title: "plants eat soil", statement: "x", correction: "y" }, [])).toBeNull();
    const id = added!.myth.id;
    const once = applyMythReview(added!.nb, id, true);
    expect(once.busted).toBe(false);
    expect(once.nb.myths[0].bustCount).toBe(1);
    // same day again doesn't count twice
    const sameDay = applyMythReview(once.nb, id, true);
    expect(sameDay.nb.myths[0].bustCount).toBe(1);
    // simulate a review yesterday, then today
    const yesterday = { ...sameDay.nb, myths: sameDay.nb.myths.map((m) => ({ ...m, card: { ...m.card!, last_review: "2020-01-01T00:00:00.000Z" } })) };
    const twice = applyMythReview(yesterday, id, true);
    expect(twice.busted).toBe(true);
    expect(twice.nb.myths[0].status).toBe("busted");
  });
});

describe("notebooks", () => {
  it("turns flashcards into concept maps of at most 12", () => {
    const cards = Array.from({ length: 15 }, (_, i) => ({ term: `Term ${i}`, definition: `Definition ${i}` }));
    const nb = notebookFromFlashcards("Deck", cards, "quizlet");
    expect(nb.maps).toHaveLength(2);
    expect(nb.maps[0].concepts).toHaveLength(12);
    expect(nb.notes).toContain("Term 0: Definition 0");
  });

  it("strips progress when sharing and copying", () => {
    const { nb, linkId } = withLink(demoNotebook());
    const reviewed = applyLinkReview(nb, "m_demo", linkId, { rating: 3, hintsUsed: 0, revealed: false }).nb;
    const shared = shareableCopy({ ...reviewed, wrongAnswers: [{ at: "", linkId, question: "q", answer: "a" }] });
    expect(shared.maps[0].links[0].card).toBeNull();
    expect(shared.wrongAnswers).toHaveLength(0);
    const copy = copyAsNew(shared);
    expect(copy.id).not.toBe(nb.id);
  });

  it("writes grammatical why-questions", () => {
    expect(whyQuestion("Sunlight", "leads_to", "Glucose")).toBe("How does Sunlight lead to Glucose?");
    expect(whyQuestion("A", "is_part_of", "B")).toMatch(/^Why is A part of B\?/);
  });
});

describe("demo AI (offline fallback)", () => {
  const notes = `The water cycle moves water around Earth.
Evaporation: the sun heats water in oceans and lakes, turning it into water vapor.
Condensation: water vapor cools in the atmosphere and forms clouds.
Precipitation: when clouds get heavy, water falls as rain or snow.
Collection: water gathers in rivers, lakes and oceans, and the cycle repeats.
Transpiration is when plants release water vapor from their leaves.`;

  it("extracts concepts that satisfy the output schema", async () => {
    const out = await runMock("extract", { notes });
    expect(TASKS.extract.out.safeParse(out).success).toBe(true);
    const labels = out.maps.flatMap((m) => m.concepts.map((c) => c.label.toLowerCase()));
    expect(labels).toEqual(expect.arrayContaining(["evaporation", "condensation"]));
    expect(mapsFromExtract(out)[0].concepts[0]).toHaveProperty("x");
  });

  it("grades with a hint ladder and reveals on the last rung", async () => {
    const link = { source: { label: "Evaporation", description: "the sun heats water, turning it into water vapor" }, target: { label: "Condensation", description: "water vapor cools and forms clouds" }, type: "leads_to" as const };
    const base = { mode: "link" as const, link, question: "How does evaporation lead to condensation?", notes, recentWrong: [] };
    const lazy = await runMock("grade", { ...base, answer: "idk", attempt: 1, mustReveal: false });
    expect(lazy.verdict).toBe("low_effort");
    const good = await runMock("grade", { ...base, answer: "The sun heats water into water vapor, which then cools in the atmosphere and forms clouds", attempt: 1, mustReveal: false });
    expect(good.verdict).toBe("correct");
    const wrong = await runMock("grade", { ...base, answer: "bananas are purple fruit", attempt: 1, mustReveal: false });
    expect(wrong.verdict).not.toBe("correct");
    expect(wrong.followUp.length).toBeGreaterThan(0);
    expect(wrong.reveal).toBeNull();
    const reveal = await runMock("grade", { ...base, answer: "bananas are purple fruit", attempt: 3, mustReveal: true });
    expect(reveal.reveal).not.toBeNull();
    expect(TASKS.grade.out.safeParse(reveal).success).toBe(true);
  });

  it("Ask Lin never reveals before it is allowed", async () => {
    const messages = [{ role: "student" as const, text: "What is condensation?" }];
    const first = await runMock("chat", { notes, messages, realAttempts: 0, allowReveal: false });
    expect(first.kind).not.toBe("reveal");
    const nudge = await runMock("chat", { notes, messages: [...messages, { role: "lin", text: first.message }, { role: "student", text: "just tell me" }], realAttempts: 0, allowReveal: false });
    expect(nudge.countsAsAttempt).toBe(false);
    const reveal = await runMock("chat", { notes, messages: [...messages, { role: "student", text: "it is when vapor gets hot" }], realAttempts: 3, allowReveal: true });
    expect(reveal.kind).toBe("reveal");
    expect(TASKS.chat.out.safeParse(reveal).success).toBe(true);
  });

  it("refuses handwriting without a real model", async () => {
    await expect(runMock("transcribe", { mimeType: "image/png", dataBase64: "AAAA" })).rejects.toThrow(/Gemini/);
  });
});
