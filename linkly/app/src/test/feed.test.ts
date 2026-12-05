import { describe, expect, it } from "vitest";
import { buildFeed, spaceOut, type FeedCard } from "@/lib/feed";
import { demoNotebook } from "@/lib/demo";

describe("feed", () => {
  const nb = demoNotebook();
  const profile = { dailyNew: 10 };

  it("starts with new material as flip cards and never runs dry", () => {
    const seen = new Set<string>();
    const first = buildFeed([nb], profile, { seed: 1, count: 12, offset: 0, seen });
    expect(first.length).toBe(12);
    expect(first[0].kind).toBe("flip");
    for (const c of first) if ("linkId" in c) seen.add(c.linkId);
    const more = buildFeed([nb], profile, { seed: 1, count: 12, offset: 12, seen });
    expect(more.length).toBe(12);
    expect(new Set([...first, ...more].map((c) => c.key)).size).toBe(24);
  });

  it("mixes card kinds once material is known, and true/false cards are well formed", () => {
    const studied = {
      ...nb,
      maps: nb.maps.map((m) => ({
        ...m,
        links: m.links.map((l) => ({
          ...l,
          status: "real" as const,
          card: {
            due: new Date(Date.now() + 864e5).toISOString(),
            stability: 3,
            difficulty: 5,
            elapsed_days: 1,
            scheduled_days: 3,
            learning_steps: 0,
            reps: 2,
            lapses: 0,
            state: 2,
            last_review: new Date().toISOString(),
          } as never,
        })),
      })),
    };
    const cards = buildFeed([studied], profile, { seed: 7, count: 40, offset: 0, seen: new Set() });
    const kinds = new Set(cards.map((c) => c.kind));
    expect(kinds.has("flip")).toBe(true);
    expect(kinds.has("truefalse")).toBe(true);
    for (const c of cards) {
      if (c.kind === "truefalse") expect(c.statement.length).toBeGreaterThan(5);
      if (c.kind === "which") {
        expect(c.options).toContain(c.answer);
        expect(c.description.toLowerCase()).not.toContain(c.answer.toLowerCase());
      }
    }
  });

  it("includes AI flashcards: due ones up front, then new ones", () => {
    const now = new Date();
    const past = new Date(now.getTime() - 30 * 864e5).toISOString();
    const flash = {
      ...nb,
      maps: [],
      flashcards: [
        {
          id: "c-due",
          front: "Due?",
          back: "Yes",
          createdAt: past,
          card: { due: past, stability: 2, difficulty: 5, elapsed_days: 3, scheduled_days: 2, learning_steps: 0, reps: 1, lapses: 0, state: 2, last_review: past },
        },
        { id: "c-new", front: "New?", back: "Yes", createdAt: past, card: null },
      ],
    };
    const cards = buildFeed([flash], profile, { seed: 3, count: 2, offset: 0, seen: new Set() });
    expect(cards.map((c) => (c.kind === "card" ? `${c.cardId}:${c.fresh}` : c.kind))).toEqual(["c-due:false", "c-new:true"]);
  });

  it("takes turns between notebooks for due cards", () => {
    const now = new Date();
    const past = new Date(now.getTime() - 30 * 864e5).toISOString();
    const deck = (id: string, n: number, lapses: number) => ({
      ...nb,
      id,
      maps: [],
      flashcards: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, front: `${id} term ${i}?`, back: `Answer ${i}`, createdAt: past, card: { due: past, stability: 1 + lapses, difficulty: 5, elapsed_days: 30, scheduled_days: 1, learning_steps: 0, reps: 2, lapses, state: 2, last_review: past } })),
    });
    // "big" is much more forgotten, so sorting by memory alone would put all of it first.
    const cards = buildFeed([deck("big", 8, 0), deck("small", 4, 40)], profile, { seed: 5, count: 6, offset: 0, seen: new Set() });
    const books = cards.filter((c) => c.kind === "card").map((c) => c.nbId);
    expect(books.slice(0, 4)).toContain("small");
    expect(books.slice(0, 4)).toContain("big");
  });

  it("is empty without notebooks", () => {
    expect(buildFeed([], profile, { seed: 1, count: 5, offset: 0, seen: new Set() })).toEqual([]);
  });

  it("quotes note lines as plain sentences, without list marks or bold", () => {
    const notes =
      "> **In short:** these notes cover the water cycle and why rain falls.\n- **Runoff:** water that flows over the ground into rivers and lakes.\n1. Condensation is water vapour cooling into tiny droplets that form clouds.";
    const plain = { ...nb, notes, guide: undefined };
    const facts = Array.from({ length: 30 }, (_, i) => buildFeed([plain], profile, { seed: i + 1, count: 12, offset: 0, seen: new Set() }))
      .flat()
      .filter((c) => c.kind === "fact");
    expect(facts.length).toBeGreaterThan(0);
    for (const f of facts)
      if (f.kind === "fact") {
        expect(f.text).not.toMatch(/^[-*>\d]|\*\*/);
        expect(f.text).not.toMatch(/these notes cover/i);
      }
  });
});

describe("spaceOut", () => {
  it("keeps cards on the same idea apart", () => {
    const base = { nbId: "n", topic: "T" };
    const card = (key: string, front: string): FeedCard => ({ ...base, kind: "card", key, cardId: key, front, back: "b", fresh: false });
    const fact = (key: string, text: string): FeedCard => ({ ...base, kind: "fact", key, text });
    const out = spaceOut([card("1", "Condensation"), fact("2", "Condensation: vapor cools."), card("3", "Runoff"), card("4", "Clouds"), card("5", "Evaporation")]);
    const at = (k: string) => out.findIndex((c) => c.key === k);
    expect(Math.abs(at("1") - at("2"))).toBeGreaterThan(2);
    expect(out).toHaveLength(5);
  });
});
