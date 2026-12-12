import { describe, expect, it } from "vitest";
import {
  schedule,
  retrievability,
  isDue,
  linkMastery,
  linkLevel,
  ratingFromAttempt,
  conceptMastery,
  LIT_THRESHOLD,
  studyPlan,
  questionDepth,
  newAllowance,
  examPace,
  fitToExam,
  practiceTest,
  daysUntilExam,
  litStars,
} from "@/lib/srs";
import { recordStudy, currentStreak, addDays, dayKey, isLowEffort, weekStats, asSentence, tidyQuestion } from "@/lib/util";
import {
  applyLinkReview,
  applyMythReview,
  addMyth,
  newLink,
  notebookFromFlashcards,
  shareableCopy,
  copyAsNew,
  garbledFront,
  mapsFromExtract,
  normalizeNotebook,
  recordAsked,
  removeLink,
  setExamDate,
  withGhostLinks,
} from "@/lib/notebook";
import { demoNotebook } from "@/lib/demo";
import { runMock } from "@/lib/ai/mock";
import { TASKS } from "@/lib/ai/schemas";
import { parseTaskOutput } from "@/lib/ai/json";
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

  it("fills a study session: due reviews first, then new links within the daily cap", () => {
    const nb = demoNotebook(); // 4 ghost links
    const fresh = studyPlan([nb], {}, 15);
    expect(fresh.due).toBe(0);
    expect(fresh.fresh).toBe(4);
    expect(fresh.queue.every((i) => i.kind === "link" && i.fresh)).toBe(true);
    // 5 minutes only fits 3 new links (about 2 minutes each).
    expect(studyPlan([nb], {}, 5).queue).toHaveLength(3);
    // Learn one, make it due: it comes first.
    const first = fresh.queue[0] as { linkId: string };
    const learned = applyLinkReview(nb, "m_demo", first.linkId, { rating: 3, hintsUsed: 0, revealed: false }).nb;
    const later = new Date(Date.now() + 90 * 86_400_000);
    const plan = studyPlan([learned], { dailyNew: 10 }, 15, later);
    expect(plan.due).toBe(1);
    expect(plan.queue[0]).toMatchObject({ kind: "link", linkId: first.linkId });
    expect(plan.queue[0]).not.toHaveProperty("fresh", true);
  });

  it("caps new links per day", () => {
    let nb = demoNotebook();
    expect(newAllowance([nb], { dailyNew: 2 })).toBe(2);
    for (const id of ["l_sun_glu", "l_h2o_o2"]) nb = applyLinkReview(nb, "m_demo", id, { rating: 3, hintsUsed: 0, revealed: false }).nb;
    expect(newAllowance([nb], { dailyNew: 2 })).toBe(0);
    expect(studyPlan([nb], { dailyNew: 2 }, 25).queue).toHaveLength(0);
    expect(studyPlan([nb], { dailyNew: 2 }, 25).fresh).toBe(2);
  });
});

describe("ghost links", () => {
  it("become real once explained, and don't count toward mastery before", () => {
    const nb = demoNotebook();
    const map = nb.maps[0];
    expect(map.links.every((l) => l.status === "ghost")).toBe(true);
    expect(conceptMastery(map, "c_sun")).toBe(0);
    expect(litStars(nb)).toBe(0);
    const r = applyLinkReview(nb, "m_demo", "l_sun_glu", { rating: 3, hintsUsed: 0, revealed: false });
    const link = r.nb.maps[0].links.find((l) => l.id === "l_sun_glu")!;
    expect(link.status).toBe("real");
    expect(r.starsLit).toBe(2);
    // Revealed answers still make it real, but weak.
    const shown = applyLinkReview(nb, "m_demo", "l_h2o_o2", { rating: 1, hintsUsed: 2, revealed: true }).nb.maps[0].links.find((l) => l.id === "l_h2o_o2")!;
    expect(shown.status).toBe("real");
    expect(linkLevel(shown)).toBe("weak");
  });

  it("come from extraction, skipping unknown labels, self-links and duplicates", () => {
    const maps = mapsFromExtract({
      title: "t",
      subject: "s",
      maps: [
        {
          title: "m",
          concepts: [
            { label: "Sun", description: "", sourceQuote: "" },
            { label: "Rain", description: "", sourceQuote: "" },
          ],
          links: [
            { from: "sun", to: "Rain", type: "causes" },
            { from: "Rain", to: "Sun", type: "leads_to" },
            { from: "Sun", to: "Sun", type: "causes" },
            { from: "Moon", to: "Rain", type: "causes" },
          ],
        },
      ],
    });
    expect(maps[0].links).toHaveLength(1);
    expect(maps[0].links[0]).toMatchObject({ type: "causes", status: "ghost", card: null });
  });

  it("migrates old flashcard suggestions", () => {
    const nb = demoNotebook();
    const old = { ...nb, maps: [{ ...nb.maps[0], links: [], suggestions: [{ source: "c_sun", target: "c_glu", type: "leads_to" as const }] }] };
    const fixed = normalizeNotebook(old);
    expect(fixed.maps[0].suggestions).toBeUndefined();
    expect(fixed.maps[0].links[0]).toMatchObject({ source: "c_sun", status: "ghost" });
    expect(withGhostLinks(fixed.maps[0], [{ source: "c_glu", target: "c_sun", type: "causes" }]).links).toHaveLength(1);
  });

  it("can be removed and remember asked questions", () => {
    let nb = recordAsked(demoNotebook(), "m_demo", "l_sun_glu", "Why?");
    expect(nb.maps[0].links.find((l) => l.id === "l_sun_glu")!.asked).toEqual(["Why?"]);
    nb = removeLink(nb, "m_demo", "l_sun_glu");
    expect(nb.maps[0].links.find((l) => l.id === "l_sun_glu")).toBeUndefined();
  });
});

describe("question depth", () => {
  it("goes explain → apply → transfer as memory gets stronger, and back after a miss", () => {
    const nb = demoNotebook();
    const ghost = nb.maps[0].links[0];
    expect(questionDepth(ghost)).toBe("explain");
    let cur = applyLinkReview(nb, "m_demo", ghost.id, { rating: 3, hintsUsed: 0, revealed: false }).nb;
    let link = cur.maps[0].links.find((l) => l.id === ghost.id)!;
    expect(questionDepth(link)).toBe("apply");
    // One great answer isn't enough for what-ifs; a strong memory that held up twice is.
    link = { ...link, card: { ...link.card!, stability: 30 } };
    expect(questionDepth(link)).toBe("apply");
    link = { ...link, history: [...link.history, { at: new Date().toISOString(), rating: 3, hintsUsed: 0, revealed: false }] };
    expect(questionDepth(link)).toBe("transfer");
    cur = applyLinkReview(cur, "m_demo", ghost.id, { rating: 1, hintsUsed: 2, revealed: true }).nb;
    expect(questionDepth(cur.maps[0].links.find((l) => l.id === ghost.id)!)).toBe("explain");
  });
});

describe("exams", () => {
  const inDays = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return dayKey(d);
  };

  it("counts days and paces new links to finish a day early", () => {
    const nb = { ...demoNotebook(), examDate: inDays(3) };
    expect(daysUntilExam(nb)).toBe(3);
    expect(examPace(nb)).toBe(2); // 4 links over 2 days
    // The exam pace beats a low daily cap.
    expect(newAllowance([nb], { dailyNew: 1 })).toBe(2);
    expect(examPace({ ...nb, examDate: inDays(-1) })).toBe(0);
  });

  it("pulls reviews in to the evening before the exam", () => {
    const exam = inDays(4);
    const card = schedule(null, 4, new Date());
    const far = { ...card, due: new Date(Date.now() + 30 * 86_400_000).toISOString() };
    const fitted = fitToExam(far, exam);
    const eve = new Date(fitted.due);
    expect(dayKey(eve)).toBe(inDays(3));
    expect(eve.getHours()).toBe(18);
    // Already before the exam: unchanged.
    const soon = { ...card, due: new Date(Date.now() + 86_400_000).toISOString() };
    expect(fitToExam(soon, exam).due).toBe(soon.due);
    // Setting the date moves existing reviews too.
    const nb = applyLinkReview(demoNotebook(), "m_demo", "l_sun_glu", { rating: 4, hintsUsed: 0, revealed: false }).nb;
    const withFar = { ...nb, maps: nb.maps.map((m) => ({ ...m, links: m.links.map((l) => (l.card ? { ...l, card: far } : l)) })) };
    const set = setExamDate(withFar, exam);
    expect(dayKey(new Date(set.maps[0].links.find((l) => l.id === "l_sun_glu")!.card!.due))).toBe(inDays(3));
  });

  it("builds a practice test: weakest learned links first", () => {
    let nb = demoNotebook();
    nb = applyLinkReview(nb, "m_demo", "l_sun_glu", { rating: 4, hintsUsed: 0, revealed: false }).nb;
    nb = applyLinkReview(nb, "m_demo", "l_h2o_o2", { rating: 1, hintsUsed: 2, revealed: true }).nb;
    const t = practiceTest(nb);
    expect(t).toHaveLength(4);
    expect(t[0]).toMatchObject({ linkId: "l_h2o_o2" });
    expect(t[1]).toMatchObject({ linkId: "l_sun_glu" });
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

  it("drops garbled cards from older generators", () => {
    expect(garbledFront("What does mitochondrion is the organelle that produce?")).toBe(true);
    expect(garbledFront("What does the mitochondrion produce?")).toBe(false);
  });

  it("writes grammatical why-questions", () => {
    expect(whyQuestion("Sunlight", "leads_to", "Glucose")).toBe("How does sunlight lead to glucose?");
    expect(whyQuestion("Condensation", "produces", "Clouds", "Vapor cools into droplets that form clouds.")).toBe("How does condensation produce clouds?");
    expect(whyQuestion("DNA", "produces", "The Krebs Cycle")).toBe("How does DNA produce the Krebs Cycle?");
    expect(whyQuestion("Darwin", "causes", "evolution theory", "Ideas from Darwin shaped it.")).toBe("Why does Darwin cause evolution theory?");
    expect(whyQuestion("A", "is_part_of", "B")).toMatch(/^Why is A part of B\?/);
    expect(whyQuestion("Stomata", "leads_to", "Calvin cycle")).toBe("How does stomata lead to the Calvin cycle?");
    expect(whyQuestion("Light", "increases", "Calvin cycle")).toBe("Why does more light mean more Calvin cycle?");
    expect(whyQuestion("Mendelian genetics", "leads_to", "Hooke's law")).toBe("How does Mendelian genetics lead to Hooke's law?");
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
    // The demo AI also proposes links (they become ghost links).
    expect(out.maps.some((m) => m.links.length > 0)).toBe(true);
  });

  it("links an idea to its neighbour in a chain sentence, in order, not to the chain's first idea", async () => {
    const chain = `Evaporation: The sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
Condensation: As water vapor rises it cools and changes into tiny droplets that form clouds.
Precipitation: When cloud droplets grow heavy they fall as rain, snow, sleet or hail.
Runoff: Water that flows over the land surface into streams and rivers and returns to the ocean.
Infiltration: Water soaks into the soil and becomes groundwater stored in underground aquifers.
Evaporation leads to condensation, condensation leads to precipitation, and precipitation leads to runoff and infiltration.`;
    const out = await runMock("extract", { notes: chain });
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from.toLowerCase()}>${l.to.toLowerCase()}`));
    expect(links).toEqual(expect.arrayContaining(["evaporation>condensation", "condensation>precipitation", "precipitation>runoff", "precipitation>infiltration"]));
    expect(links).not.toContain("precipitation>evaporation");
    expect(links).not.toContain("runoff>infiltration");
  });

  it("chains a cycle's steps in the order the text tells them, not the order of the definitions", async () => {
    const cycle = `These notes cover evaporation, condensation, precipitation, runoff, infiltration and transpiration.

The water cycle moves water between the land, the oceans and the sky. The sun heats water in oceans and lakes, which causes evaporation. Evaporation leads to condensation, and condensation produces clouds. Clouds are carried by wind. Precipitation returns water to the ground, where runoff flows into rivers and infiltration soaks into the soil.

Evaporation: water turns from liquid into vapour when the sun heats it.
Condensation: water vapour cools and turns back into tiny liquid droplets.
Precipitation: water falls from clouds as rain, snow, sleet or hail.
Runoff: water that flows over the ground into rivers, lakes and the sea.
Infiltration: water that soaks down into the soil and becomes groundwater.
Transpiration: plants release water vapour from their leaves into the air.`;
    const out = await runMock("extract", { notes: cycle });
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from.toLowerCase()}>${l.to.toLowerCase()}`));
    expect(links).toEqual(expect.arrayContaining(["evaporation>condensation", "condensation>clouds", "clouds>precipitation"]));
    for (const wrong of ["runoff>infiltration", "infiltration>transpiration", "transpiration>clouds", "precipitation>evaporation", "condensation>precipitation"]) expect(links).not.toContain(wrong);
  });

  it("asks deeper questions and never repeats one", async () => {
    const link = { source: { label: "Evaporation" }, target: { label: "Condensation" }, type: "leads_to" as const };
    const explain = await runMock("question", { link, notes });
    const again = await runMock("question", { link, notes, previous: [explain.question] });
    expect(again.question).not.toBe(explain.question);
    const apply = await runMock("question", { link, notes, depth: "apply" });
    const transfer = await runMock("question", { link, notes, depth: "transfer" });
    expect(new Set([explain.question, apply.question, transfer.question]).size).toBe(3);
  });

  it("judges a challenge against the notes", async () => {
    const keep = await runMock("challenge", { link: { source: { label: "Condensation" }, target: { label: "Clouds" }, type: "produces" }, argument: "they are unrelated", notes });
    expect(keep.verdict).toBe("keep");
    const remove = await runMock("challenge", { link: { source: { label: "Transpiration" }, target: { label: "Precipitation" }, type: "causes" }, argument: "notes never say that", notes });
    expect(remove.verdict).toBe("remove");
    expect(TASKS.challenge.out.safeParse(remove).success).toBe(true);
  });

  it("grades with a hint ladder and reveals on the last rung", async () => {
    const link = {
      source: { label: "Evaporation", description: "the sun heats water, turning it into water vapor" },
      target: { label: "Condensation", description: "water vapor cools and forms clouds" },
      type: "leads_to" as const,
    };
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

  it("doesn't make a key term from a plain statement", async () => {
    const source = `Evaporation: the sun heats water and turns it into vapor.\nClouds are carried by wind across the sky.\nTranspiration is when plants release water vapor.\nPrecipitation is water falling as rain or snow.`;
    const out = await runMock("notes", { source, kind: "notes", title: "" } as never);
    const terms = out.guide.split("## Key terms")[1] ?? "";
    expect(terms).toContain("**Transpiration**");
    expect(terms).toContain("**Precipitation**");
    expect(terms).not.toContain("**Clouds**");
  });

  it("doesn't mark bare keywords or nonsense as right", async () => {
    const link = {
      source: { label: "Evaporation", description: "the sun heats water, turning it into water vapor" },
      target: { label: "Condensation", description: "water vapor cools and forms clouds" },
      type: "leads_to" as const,
    };
    const base = { mode: "link" as const, link, question: "How does evaporation lead to condensation?", notes, recentWrong: [], attempt: 1, mustReveal: false };
    const keywords = await runMock("grade", { ...base, answer: "condensation precipitation" });
    expect(keywords.verdict).toBe("incorrect");
    const labels = await runMock("grade", { ...base, answer: "evaporation leads to condensation" });
    expect(labels.verdict).not.toBe("correct");
    const nonsense = await runMock("grade", { ...base, answer: "my dog likes long walks in the park" });
    expect(nonsense.verdict).toBe("incorrect");
    const short = await runMock("grade", { ...base, answer: "the vapor cools into clouds" });
    expect(short.verdict).toBe("correct");
  });

  it("explain it back counts other word forms as covered", async () => {
    const out = await runMock("explain", {
      notes,
      topic: "Water cycle",
      concepts: [{ label: "Evaporation" }, { label: "Condensation" }, { label: "Precipitation" }],
      links: [],
      explanation: "Water evaporates in the sun, then condenses into clouds and falls back down as precipitation.",
    });
    expect(out.covered).toEqual(["Evaporation", "Condensation", "Precipitation"]);
  });

  it("writes exam answers without doubled labels and marks keywords as wrong", async () => {
    const exam = await runMock("exam", {
      notes,
      title: "Water cycle",
      topics: [
        {
          title: "Water cycle",
          concepts: [
            { label: "Evaporation", description: "Evaporation: the sun heats water and turns it into vapor" },
            { label: "Condensation", description: "water vapor cools and forms clouds" },
            { label: "Precipitation", description: "water falls from clouds as rain" },
            { label: "Collection", description: "water gathers in rivers and lakes" },
          ],
          links: ["Evaporation leads to Condensation"],
        },
      ],
      count: 5,
      weak: [],
      learner: "",
      level: "standard",
    });
    const evap = exam.questions.find((q) => q.model.startsWith("Evaporation"))!;
    expect(evap.model).toBe("Evaporation: the sun heats water and turns it into vapor");
    expect(evap.prompt).not.toMatch(/_____:/);
    const marked = await runMock("mark", {
      notes,
      items: [
        { prompt: "Why does evaporation lead to condensation?", model: "The sun heats water into vapor, which cools and forms clouds.", answer: "evaporation condensation" },
        {
          prompt: "Why does evaporation lead to condensation?",
          model: "The sun heats water into vapor, which cools and forms clouds.",
          answer: "The sun heats the water so it becomes vapor that later cools into clouds",
        },
      ],
    });
    expect(marked.results[0].score).toBe(0);
    expect(marked.results[1].score).toBe(1);
  });

  it("guided talk never reveals before it is allowed; explain mode answers at once", async () => {
    const messages = [{ role: "student" as const, text: "What is condensation?" }];
    const first = await runMock("chat", { notes, messages, realAttempts: 0, allowReveal: false, mode: "guide" });
    expect(first.kind).not.toBe("reveal");
    const nudge = await runMock("chat", {
      notes,
      messages: [...messages, { role: "lin", text: first.message }, { role: "student", text: "just tell me" }],
      realAttempts: 0,
      allowReveal: false,
      mode: "guide",
    });
    expect(nudge.countsAsAttempt).toBe(false);
    const reveal = await runMock("chat", { notes, messages: [...messages, { role: "student", text: "it is when vapor gets hot" }], realAttempts: 3, allowReveal: true, mode: "guide" });
    expect(reveal.kind).toBe("reveal");
    const direct = await runMock("chat", { notes, messages, realAttempts: 0, allowReveal: true, mode: "explain" });
    expect(direct.kind).toBe("reveal");
    expect(TASKS.chat.out.safeParse(reveal).success).toBe(true);
  });

  it("explain-mode talk answers about every idea asked, once", async () => {
    const out = await runMock("chat", { notes, messages: [{ role: "student", text: "How does Evaporation relate to Condensation?" }], realAttempts: 0, allowReveal: true, mode: "explain" });
    expect(out.message.toLowerCase()).toContain("evaporation");
    expect(out.message.toLowerCase()).toContain("condensation");
    const parts = out.message.split(/(?<=\.)\s+/);
    expect(new Set(parts).size).toBe(parts.length);
    expect(out.message).not.toMatch(/in your own words\?$/);
  });

  it("refuses handwriting without a real model", async () => {
    await expect(runMock("transcribe", { mimeType: "image/png", dataBase64: "AAAA" })).rejects.toThrow(/Gemini/);
  });
});

describe("visual lessons", () => {
  it("demo AI picks a template and only uses known labels", async () => {
    const nb = demoNotebook();
    const { diagramInput } = await import("@/lib/lesson");
    const whole = await runMock("diagram", diagramInput(nb, nb.maps[0]));
    expect(TASKS.diagram.out.safeParse(whole).success).toBe(true);
    const labels = new Set(whole.items.map((i) => i.label));
    for (const e of whole.edges) expect(labels.has(e.from) && labels.has(e.to)).toBe(true);
    const focused = await runMock("diagram", diagramInput(nb, nb.maps[0], "l_sun_glu"));
    expect(focused.kind).toBe("cause_effect");
    expect(focused.title).toBe("Sunlight leads to Glucose");
    expect(focused.items.map((i) => i.label)).toEqual(expect.arrayContaining(["Sunlight", "Glucose"]));
    const cycle = await runMock("diagram", {
      notes: "The water cycle repeats. Evaporation then condensation then rain.",
      title: "Water",
      concepts: [{ label: "Rain" }, { label: "Evaporation" }, { label: "Condensation" }],
      links: [],
    });
    expect(cycle.kind).toBe("cycle");
    expect(cycle.items.map((i) => i.label)).toEqual(["Evaporation", "Condensation", "Rain"]);
  });

  it("walkthrough covers every link once, in the AI's order, with fallbacks", async () => {
    const { walkSteps } = await import("@/lib/lesson");
    const map = demoNotebook().maps[0];
    const steps = walkSteps(map, {
      intro: "",
      outro: "",
      steps: [
        { id: "l_co2_glu", say: "CO2 becomes sugar." },
        { id: "nope", say: "made up" },
        { id: "l_co2_glu", say: "again" },
      ],
    });
    expect(steps.map((s) => s.linkId)).toEqual(["l_co2_glu", "l_sun_glu", "l_h2o_o2", "l_chl_sun"]);
    expect(steps[0].say).toBe("CO2 becomes sugar.");
    expect(steps[1].say).not.toMatch(/^Sunlight leads to Glucose/);
    expect(steps[1].say.length).toBeGreaterThan(0);
  });

  it("repairs a sloppy diagram from a small model", () => {
    const fixed = parseTaskOutput("diagram", JSON.stringify({ kind: "Cause_Effect", title: "t", items: [{ label: "A" }, { label: "B", detail: "b" }], edges: [{ from: "A", to: "B" }] }));
    expect(fixed.kind).toBe("cause_effect");
    expect(fixed.items[0]).toEqual({ label: "A", detail: "", icon: "", parent: "", side: "left", when: "", value: "", row: 0, col: 0 });
    expect(fixed.sides).toEqual({ left: "", right: "" });
    expect(fixed.trends).toEqual([]);
  });
});

describe("baselines: chemistry trends and accounting", () => {
  it("periodic trends: increase/decrease links and a trend grid", async () => {
    const { PERIODIC_TRENDS } = await import("@/lib/samples");
    const { diagramInput } = await import("@/lib/lesson");
    const out = await runMock("extract", { notes: PERIODIC_TRENDS.notes, title: PERIODIC_TRENDS.title });
    const maps = mapsFromExtract(out);
    const types = maps.flatMap((m) => m.links.map((l) => l.type));
    expect(types).toEqual(expect.arrayContaining(["increases"]));
    const nb = { ...demoNotebook(), id: "chem", notes: PERIODIC_TRENDS.notes, maps };
    const d = await runMock("diagram", diagramInput(nb, maps[0]));
    expect(d.kind).toBe("trend");
    const radius = d.trends.find((t) => t.quantity === "Atomic Radius");
    expect(radius).toMatchObject({ across: "decreases", down: "increases" });
    expect(d.trends.find((t) => t.quantity === "Ionization Energy")).toMatchObject({ across: "increases", down: "decreases" });
    expect(d.trends.find((t) => t.quantity === "Shielding")).toMatchObject({ across: "none", down: "increases" });
    expect(TASKS.diagram.out.safeParse(d).success).toBe(true);
  });

  it("accounting: a balance diagram for the accounting equation", async () => {
    const { ACCOUNTING_BASICS } = await import("@/lib/samples");
    const { diagramInput } = await import("@/lib/lesson");
    const out = await runMock("extract", { notes: ACCOUNTING_BASICS.notes, title: ACCOUNTING_BASICS.title });
    const maps = mapsFromExtract(out);
    const nb = { ...demoNotebook(), id: "acct", notes: ACCOUNTING_BASICS.notes, maps };
    const d = await runMock("diagram", diagramInput(nb, maps[0]));
    expect(d.kind).toBe("balance");
    expect(d.relation).toBe("=");
    expect(d.items.filter((i) => i.side === "left").map((i) => i.label)).toEqual(["Assets"]);
    expect(d.items.filter((i) => i.side === "right").map((i) => i.label)).toEqual(["Liabilities", "Equity"]);
    expect(TASKS.diagram.out.safeParse(d).success).toBe(true);
  });

  it("demo concept names keep apostrophes lower case (Owner's, not Owner'S)", async () => {
    const { ACCOUNTING_BASICS } = await import("@/lib/samples");
    const out = await runMock("extract", { notes: ACCOUNTING_BASICS.notes, title: ACCOUNTING_BASICS.title });
    const labels = out.maps.flatMap((m) => m.concepts.map((c) => c.label));
    expect(labels.some((l) => /'[A-Z]/.test(l))).toBe(false);
  });

  it("trend links get prediction questions", async () => {
    const link = { source: { label: "Nuclear charge" }, target: { label: "Atomic radius" }, type: "decreases" as const };
    expect(whyQuestion("Nuclear charge", "decreases", "Atomic radius")).toBe("Why does more nuclear charge mean less atomic radius?");
    const q = await runMock("question", { link, notes: "", depth: "apply" });
    expect(q.question).toMatch(/^Predict/);
  });
});

describe("auto layout", () => {
  it("places linked concepts nearer than unlinked ones, without overlaps", async () => {
    const { autoLayout } = await import("@/lib/layout");
    const ids = Array.from({ length: 10 }, (_, i) => `c${i}`);
    const edges = [
      { source: "c0", target: "c1" },
      { source: "c1", target: "c2" },
      { source: "c3", target: "c4" },
    ];
    const pos = autoLayout(ids, edges);
    const p = (id: string) => pos.get(id)!;
    const dist = (a: string, b: string) => Math.hypot(p(a).x - p(b).x, p(a).y - p(b).y);
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const a = p(ids[i]);
        const b = p(ids[j]);
        expect(Math.abs(a.x - b.x) >= 189 || Math.abs(a.y - b.y) >= 89).toBe(true);
      }
    const avgAll = ids.flatMap((a) => ids.filter((b) => b !== a).map((b) => dist(a, b))).reduce((x, y) => x + y) / 90;
    expect(dist("c0", "c1")).toBeLessThan(avgAll);
    expect(Math.min(...ids.map((id) => p(id).x))).toBe(40);
    // Loose concepts stay near the rest instead of drifting off.
    const xs = ids.map((id) => p(id).x);
    const ys = ids.map((id) => p(id).y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1400);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(900);
    // Same input, same picture.
    expect(autoLayout(ids, edges)).toEqual(pos);
  });
});

describe("auto layout on a dense map", () => {
  it("spreads a tightly linked map across the screen instead of stacking it in a column", async () => {
    const { autoLayout } = await import("@/lib/layout");
    // The shape Gemma drew for periodic trends: 7 concepts, 10 links.
    const ids = ["groups", "zeff", "shield", "radius", "ie", "en", "metal"];
    const pairs = [
      ["zeff", "radius"],
      ["zeff", "ie"],
      ["zeff", "en"],
      ["shield", "zeff"],
      ["shield", "radius"],
      ["radius", "ie"],
      ["ie", "en"],
      ["en", "metal"],
      ["groups", "radius"],
      ["groups", "zeff"],
    ];
    const pos = autoLayout(
      ids,
      pairs.map(([source, target]) => ({ source, target })),
    );
    const xs = ids.map((id) => pos.get(id)!.x);
    const ys = ids.map((id) => pos.get(id)!.y);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    expect(w).toBeGreaterThan(h);
    expect(w).toBeGreaterThan(600);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) expect(Math.abs(xs[i] - xs[j]) >= 189 || Math.abs(ys[i] - ys[j]) >= 89).toBe(true);
  });
});

describe("diagrams from connections", () => {
  const c = (id: string, label: string) => ({ id, label, description: `${label} described`, x: 0, y: 0 });
  const l = (source: string, target: string, type: "causes" | "is_part_of" | "leads_to") => ({ id: `${source}-${target}`, source, target, type, card: null, history: [], createdAt: "" });

  it("draws a single path of causes as steps and a closed one as a cycle", async () => {
    const { diagramFromMap } = await import("@/lib/diagram");
    const concepts = [c("a", "Evaporation"), c("b", "Condensation"), c("c", "Rain")];
    const path = diagramFromMap({ id: "m", title: "Water", concepts, links: [l("a", "b", "leads_to"), l("b", "c", "leads_to")] });
    expect(path.kind).toBe("process");
    expect(path.items.map((i) => i.label)).toEqual(["Evaporation", "Condensation", "Rain"]);
    const loop = diagramFromMap({ id: "m", title: "Water", concepts, links: [l("a", "b", "leads_to"), l("b", "c", "leads_to"), l("c", "a", "leads_to")] });
    expect(loop.kind).toBe("cycle");
  });

  it("draws parts and types as a tree, and branching causes as labelled arrows", async () => {
    const { diagramFromMap, topicDiagram } = await import("@/lib/diagram");
    const concepts = [c("a", "Cell"), c("b", "Nucleus"), c("c", "Ribosome")];
    const tree = diagramFromMap({ id: "m", title: "Cells", concepts, links: [l("b", "a", "is_part_of"), l("c", "a", "is_part_of")] });
    expect(tree.kind).toBe("hierarchy");
    expect(tree.items.find((i) => i.label === "Nucleus")?.parent).toBe("Cell");
    const nb = demoNotebook();
    const d = topicDiagram(nb.maps[0]);
    expect(d.kind).toBe("cause_effect");
    expect(d.edges.length).toBe(nb.maps[0].links.length);
    expect(d.edges[0].label).toBeTruthy();
  });
});

describe("diagram drawings", () => {
  it("picks a fitting drawing for an idea and falls back to a neutral one", async () => {
    const { guessIcon, resolveIcon } = await import("@/lib/icons");
    expect(guessIcon("Sunlight")).toBe("sun");
    expect(guessIcon("Glucose", "Sugar the plant uses for energy")).toBe("candy");
    expect(guessIcon("Liabilities")).toBe("landmark");
    expect(guessIcon("Zxqv")).toBe("circle-dot");
    // A saved id wins when we can draw it; an unknown one is replaced by the best guess.
    expect(resolveIcon({ label: "Water", icon: "flame" })).toBe("flame");
    expect(resolveIcon({ label: "Water", icon: "made-up" })).toBe("droplets");
  });
});

describe("review queue", () => {
  it("puts due connections first and caps new ones at the daily limit", async () => {
    const { reviewQueue, reviewCounts } = await import("@/lib/srs");
    const nb = demoNotebook();
    const all = reviewQueue([nb], {});
    expect(all.length).toBe(nb.maps[0].links.length);
    expect(reviewQueue([nb], { dailyNew: 2 }).length).toBe(2);
    expect(reviewQueue([nb], { dailyNew: 2 }, { more: true }).length).toBe(Math.min(7, all.length));
    expect(reviewCounts([nb], { dailyNew: 2 })).toMatchObject({ due: 0, freshToday: 2 });
  });
});

describe("drawings", () => {
  it("picks a drawing from an idea's words", async () => {
    const { glyphFor } = await import("@/lib/art/match");
    expect(glyphFor("Sunlight")).toBe("sun");
    expect(glyphFor("Evaporation")).toBe("vapor");
    expect(glyphFor("Liabilities")).toBe("receipt");
    expect(glyphFor("Mitochondria")).toBe("mito");
    // Chemical formulas become a labelled ball.
    expect(glyphFor("CO2")).toBe("chem:CO₂");
    expect(glyphFor("Carbon dioxide")).toBe("chem:CO₂");
    // The description and the AI's hint are fallbacks, in that order of trust.
    expect(glyphFor("Zxqv", "", "coin")).toBe("coin");
    expect(glyphFor("Zxqv", "Stored in the bank")).toBe("bank");
    expect(glyphFor("Zxqv")).toBe("");
  });

  it("every drawing the matcher can pick exists", async () => {
    const { glyphFor, RULE_IDS } = await import("@/lib/art/match");
    const { GLYPHS } = await import("@/components/art/glyphs");
    for (const id of RULE_IDS) expect(Object.keys(GLYPHS), id).toContain(id);
    // A drawing's own name always picks it.
    expect(glyphFor("Zxqv", "", "flask")).toBe("flask");
    for (const w of "sun rain cloud ocean heart brain atom coin bank crown book clock virus volcano".split(" ")) expect(Object.keys(GLYPHS), w).toContain(glyphFor(w));
  });

  it("fits an illustration only when the topic really is that subject", async () => {
    const { fitScene } = await import("@/components/art/scenes");
    const water = fitScene("Clouds & more", [{ label: "Evaporation", detail: "Water turns to vapor." }, { label: "Condensation" }, { label: "Runoff" }, { label: "Water" }]);
    expect(water?.scene.id).toBe("water-cycle");
    // Parts take the student's own words and explanations; the rest keep their default names and are marked as extra.
    const evap = water!.entries.find((e) => e.part.id === "evaporation")!;
    expect(evap.detail).toBe("Water turns to vapor.");
    expect(evap.item).toBe(0);
    expect(water!.entries.find((e) => e.part.id === "sun")!.item).toBe(-1);
    expect(fitScene("Photosynthesis", [{ label: "Sunlight" }, { label: "Chlorophyll" }, { label: "Glucose" }])?.scene.id).toBe("photosynthesis");
    // Unrelated topics get no picture.
    expect(fitScene("Inflation", [{ label: "Money supply" }, { label: "Prices" }, { label: "Demand" }])).toBeNull();
    expect(fitScene("French Revolution", [{ label: "Bastille" }, { label: "Louis XVI" }])).toBeNull();
  });
});

describe("new pictures from the demo AI", () => {
  it("draws supply and demand as a graph, a formula as symbols, and can compose a picture", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const { TASKS } = await import("@/lib/ai/schemas");
    const graph = await runMock("diagram", {
      notes: "Demand: at a lower price people buy more. Supply: at a higher price sellers offer more. Equilibrium: the price where supply equals demand.",
      title: "Markets",
      concepts: [{ label: "Demand" }, { label: "Supply" }, { label: "Equilibrium" }],
      links: [],
    });
    expect(graph.kind).toBe("graph");
    expect(graph.curves.map((c) => c.shape)).toEqual(["falling", "rising"]);
    expect(TASKS.diagram.out.safeParse(graph).success).toBe(true);

    const formula = await runMock("diagram", {
      notes: "Newton's second law: F = m × a. F is the force in newtons. m is the mass in kilograms. a is the acceleration.",
      title: "Second law",
      concepts: [{ label: "Force" }, { label: "Mass" }],
      links: [],
    });
    expect(formula.kind).toBe("formula");
    expect(formula.relation).toBe("F = m × a");
    expect(formula.items.map((i) => i.value)).toEqual(["F", "m", "a"]);

    const sketch = await runMock("sketch", {
      notes: "The sun heats the ocean. Water evaporates and forms clouds.",
      title: "Water",
      concepts: [{ label: "Sun" }, { label: "Ocean" }, { label: "Clouds" }],
      links: ["Sun causes Clouds"],
    });
    expect(TASKS.sketch.out.safeParse(sketch).success).toBe(true);
    expect(sketch.shapes.filter((x) => x.kind === "picture")).toHaveLength(3);
    expect(sketch.shapes.some((x) => x.kind === "arrow")).toBe(true);
    // Older saved diagrams have no curves: the schema fills them in.
    const { curves: _drop, ...old } = graph;
    void _drop;
    expect(TASKS.diagram.out.parse(old).curves).toEqual([]);
  });
});

import { headingOf } from "@/lib/notebook";
describe("headingOf", () => {
  it("uses the notes' own heading", () => {
    expect(headingOf("The Heart and Circulation\nThe heart pumps blood.")).toBe("The Heart and Circulation");
    expect(headingOf("# Cell biology\n- cells")).toBe("Cell biology");
    expect(headingOf("Slide 1:\nThe Heart and Circulation\nPumps")).toBe("The Heart and Circulation");
  });
  it("ignores a sentence", () => {
    expect(headingOf("He tells us that at this festive season of the year, things happen.")).toBe("");
  });
});

describe("asSentence", () => {
  it("capitalises lowercase phrases but leaves terms and mixed case alone", () => {
    expect(asSentence("water that flows over the land")).toBe("Water that flows over the land");
    expect(asSentence("pH of the soil")).toBe("pH of the soil");
    expect(asSentence("iPhone sales grew fast")).toBe("iPhone sales grew fast");
    expect(asSentence("osmosis")).toBe("osmosis");
    expect(asSentence("Already a sentence here")).toBe("Already a sentence here");
  });
});

describe("tidyQuestion", () => {
  it("shows saved term questions with curly quotes and a capital", () => {
    expect(tidyQuestion('Which term means: "the sun heats water and turns it into vapor"?')).toBe("Which term means “The sun heats water and turns it into vapor”?");
    expect(tidyQuestion('What does "osmosis" mean?')).toBe("What does “osmosis” mean?");
    expect(tidyQuestion("Why does rain fall?")).toBe("Why does rain fall?");
  });
});

describe("demo flashcards", () => {
  it("asks 'what does X cause' only when X is a plain thing", async () => {
    const notes =
      "The mitochondrion is the organelle that produces most of the cell's ATP.\nEvaporation leads to condensation, condensation leads to precipitation.\nHeat causes evaporation from lakes and oceans.";
    const out = await runMock("flashcards", { notes, title: "", count: 12, avoid: [], learner: "", level: "standard" } as never);
    const fronts = out.flashcards.map((c) => c.front);
    expect(fronts.join(" | ")).not.toMatch(/mitochondrion is the organelle|leads to condensation/i);
    expect(fronts).toContain("What does heat cause?");
  });
});

import { wrongPickNote } from "@/lib/pop";
describe("wrong pick on a which-term question", () => {
  const notes = "- **Runoff**: water that flows over the land into rivers.\n- **The mitochondrion**: The organelle that makes most ATP";
  it("says what the picked term means", () => {
    expect(wrongPickNote("Which term means “As vapor rises it cools”?", "Runoff", notes)).toBe("Runoff is a different idea: water that flows over the land into rivers.");
    expect(wrongPickNote("Which term means “x”?", "The mitochondrion", notes)).toBe("The mitochondrion is a different idea: the organelle that makes most ATP.");
  });
  it("stays quiet for other questions or undefined terms", () => {
    expect(wrongPickNote("What does runoff mean?", "Runoff", notes)).toBeNull();
    expect(wrongPickNote("Which term means “x”?", "Clouds", notes)).toBeNull();
  });
});
