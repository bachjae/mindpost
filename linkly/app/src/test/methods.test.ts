import { describe, expect, it } from "vitest";
import { noteStudy, rankMethods } from "@/lib/methods";
import { DEFAULT_PROFILE, type Profile } from "@/lib/types";

const D1 = "2026-01-01", D2 = "2026-01-02";
const run = (p: Profile, via: "cards" | "questions", n: number, right: number): Profile => {
  const ids = Array.from({ length: n }, (_, i) => `${via}${i}`);
  p = noteStudy(p, via, ids.map((id) => ({ id, right: true })), D1);
  return noteStudy(p, "recall", ids.map((id, i) => ({ id, right: i < right })), D2);
};

describe("study methods", () => {
  it("credits the earlier method, and only on a later day", () => {
    let p = noteStudy(DEFAULT_PROFILE, "cards", [{ id: "a", right: true }], D1);
    p = noteStudy(p, "questions", [{ id: "a", right: false }], D1);
    expect(p.methods).toEqual({});
    p = noteStudy(p, "cards", [{ id: "a", right: true }], D2);
    expect(p.methods).toEqual({ questions: { n: 1, ok: 1 } });
  });
  it("items studied without an answer don't score anything themselves", () => {
    let p = noteStudy(DEFAULT_PROFILE, "cards", [{ id: "a", right: true }], D1);
    p = noteStudy(p, "match", [{ id: "a" }], D2);
    expect(p.methods).toEqual({});
    expect(p.lastMethod?.a[0]).toBe("match");
  });
  it("names a best method only with enough answers and a clear lead", () => {
    expect(rankMethods(run(run(DEFAULT_PROFILE, "cards", 5, 5), "questions", 20, 4)).best).toBeNull();
    const clear = rankMethods(run(run(DEFAULT_PROFILE, "cards", 20, 19), "questions", 20, 8));
    expect(clear.best).toBe("cards");
    const close = rankMethods(run(run(DEFAULT_PROFILE, "cards", 20, 15), "questions", 20, 14));
    expect(close).toMatchObject({ best: null, tied: true });
  });
  it("stays bounded, dropping the oldest", () => {
    const p = noteStudy(noteStudy(DEFAULT_PROFILE, "cards", [{ id: "old" }], D1), "cards", Array.from({ length: 600 }, (_, i) => ({ id: `n${i}` })), D2);
    expect(Object.keys(p.lastMethod!)).toHaveLength(600);
    expect(p.lastMethod!.old).toBeUndefined();
  });
});
