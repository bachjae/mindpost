import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { TASKS } from "@/lib/ai/schemas";
import { studyCards, emptyNotebook } from "@/lib/notebook";
import { cardQueue, countDueCards, dueCards, newCards, schedule } from "@/lib/srs";
import { appList, appName, isTime, nudgePath } from "@/lib/guard";
import { reminderText } from "@/lib/push/server";

describe("AI study set (generate)", () => {
  it("validates input and the demo output matches the schema", async () => {
    expect(TASKS.generate.in.safeParse({ topic: "ab" }).success).toBe(false);
    const input = TASKS.generate.in.parse({ topic: "  How do vaccines work?  " });
    expect(input.level).toBe("course");
    const out = await runMock("generate", input);
    expect(TASKS.generate.out.safeParse(out).success).toBe(true);
    // A question names what it is about: "How do vaccines work?" -> "Vaccines".
    expect(out.title).toBe("Vaccines");
    // The demo notes are rich enough for extract to make a map.
    const maps = await runMock("extract", { notes: out.notes });
    expect(maps.maps[0].concepts.length).toBeGreaterThanOrEqual(2);
  });

  it("turns flashcards into scheduled study cards, dropping blanks and duplicates", () => {
    const cards = studyCards([
      { front: "What is X?", back: "A thing." },
      { front: "what is x?", back: "Duplicate." },
      { front: " ", back: "No front" },
      { front: "Why Y?", back: "" },
      { front: "Why Z?", back: "Because." },
    ]);
    expect(cards.map((c) => c.front)).toEqual(["What is X?", "Why Z?"]);
    expect(cards.every((c) => c.card === null)).toBe(true);
  });
});

describe("flashcard scheduling", () => {
  it("queues due cards before new ones and counts due across notebooks", () => {
    const now = new Date("2026-03-01T10:00:00Z");
    const nb = emptyNotebook("Bio");
    const [a, b, c] = studyCards([
      { front: "A", back: "a" },
      { front: "B", back: "b" },
      { front: "C", back: "c" },
    ]);
    const past = new Date(now.getTime() - 30 * 86_400_000);
    nb.flashcards = [{ ...a, card: schedule(null, 3, past) }, b, { ...c, card: schedule(null, 4, now) }];
    expect(dueCards(nb, now).map((x) => x.front)).toEqual(["A"]);
    expect(newCards(nb).map((x) => x.front)).toEqual(["B"]);
    expect(cardQueue(nb, now).map((x) => x.front)).toEqual(["A", "B"]);
    expect(countDueCards([nb, emptyNotebook("Empty")], now)).toBe(1);
  });
});

describe("scroll guard", () => {
  it("names apps and validates times", () => {
    expect(appName("tiktok")).toBe("TikTok");
    expect(appName("Duolingo")).toBe("Duolingo");
    expect(appList(["tiktok"])).toBe("TikTok");
    expect(appList(["tiktok", "youtube", "instagram"])).toBe("TikTok, YouTube or Instagram");
    expect(appList(["tiktok", "youtube", "instagram", "x"])).toBe("TikTok, YouTube, Instagram or the rest");
    expect(isTime("21:30")).toBe(true);
    expect(isTime("24:00")).toBe(false);
    expect(nudgePath("tiktok")).toBe("/nudge?app=tiktok");
  });

  it("reminder text only interrupts when something is waiting", () => {
    expect(reminderText({ apps: ["TikTok"], due: 3, fresh: 0 })?.title).toBe("3 reviews are waiting");
    expect(reminderText({ apps: ["TikTok"], due: 3, fresh: 0 })?.body).toContain("before TikTok");
    expect(reminderText({ apps: [], due: 0, fresh: 1 })?.title).toBe("1 new connection to learn");
    expect(reminderText({ apps: [], due: 0, fresh: 0 })).toBeNull();
    expect(reminderText({ apps: [], due: 0, fresh: 0 }, true)?.title).toBe("Reminders are on");
  });
});

describe("notes of any length", () => {
  it("splits long notes for the AI at paragraph breaks, keeping every character", async () => {
    const { splitForAi } = await import("@/lib/ai/client");
    const para = "Evaporation: the sun heats water and turns it into vapour. ".repeat(40);
    const notes = Array.from({ length: 120 }, (_, i) => `Section ${i}\n${para}`).join("\n\n");
    const parts = splitForAi(notes, 50_000);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(50_000);
    expect(parts.join("\n\n")).toBe(notes);
    // One enormous line is still cut into pieces that fit.
    const giant = splitForAi("x".repeat(120_000), 50_000);
    expect(giant.map((p) => p.length)).toEqual([50_000, 50_000, 20_000]);
  });
});
