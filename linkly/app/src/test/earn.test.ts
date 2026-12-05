import { describe, expect, it } from "vitest";
import { access, awardSet, balanceMs, earnSettings, gate, mergeSpent, minutesText, nativeEarn, previewSet, spend, tierFor, tierMinutes, today, takePass, DEFAULT_EARN, MAX_BANK_MIN } from "@/lib/earn";
import { DEFAULT_PROFILE, type Notebook, type Profile } from "@/lib/types";
import { dayKey } from "@/lib/util";
import { demoNotebook } from "@/lib/demo";

const MIN = 60_000;
const NOW = new Date(2026, 11, 5, 15, 0);
const on = (extra: Partial<Profile> = {}): Profile => ({ ...DEFAULT_PROFILE, earn: { on: true }, ...extra });
const withReviews = (p: Profile, reviews: number, correct = reviews): Profile => ({ ...p, days: { [dayKey(NOW)]: { reviews, correct, starsLit: 0, mythsBusted: 0 } } });

// The demo notebook has new links to learn, so the gate has something waiting.
const dueNotebook: Notebook = demoNotebook();

describe("earned scroll time", () => {
  it("is off unless switched on, and fills in defaults", () => {
    expect(earnSettings(DEFAULT_PROFILE)).toEqual(DEFAULT_EARN);
    expect(access(DEFAULT_PROFILE, [], NOW)).toBe("off");
    expect(previewSet(DEFAULT_PROFILE, { kind: "review", right: 10, of: 10 }, NOW)).toBeNull();
  });

  it("scores sets into tiers at 90, 70 and 50%", () => {
    expect(tierFor(9, 10)).toBe("great");
    expect(tierFor(10, 10)).toBe("great");
    expect(tierFor(7, 10)).toBe("good");
    expect(tierFor(5, 10)).toBe("fair");
    expect(tierFor(4, 10)).toBe("poor");
    expect(tierFor(0, 0)).toBe("poor");
  });

  it("pays more for better sets and takes a little back for poor ones", () => {
    const s = earnSettings(on());
    expect([tierMinutes("great", s), tierMinutes("good", s), tierMinutes("fair", s), tierMinutes("poor", s)]).toEqual([8, 5, 3, -2]);
    expect(tierMinutes("poor", { ...s, penalty: false })).toBe(0);
    expect(tierMinutes("great", { ...s, perSet: 10 })).toBe(16);
  });

  it("adds a set's minutes to today's bank", () => {
    const { profile, award } = awardSet(on(), { kind: "review", right: 10, of: 10 }, NOW);
    expect(award).toMatchObject({ tier: "great", minutes: 8 });
    expect(balanceMs(profile, NOW)).toBe(8 * MIN);
    expect(today(profile, NOW).sets).toHaveLength(1);
  });

  it("ignores sets that are too short unless they cleared everything", () => {
    expect(awardSet(on(), { kind: "review", right: 3, of: 3 }, NOW).award).toMatchObject({ tooShort: true, minutes: 0 });
    expect(awardSet(on(), { kind: "review", right: 3, of: 3, cleared: true }, NOW).award).toMatchObject({ minutes: 8 });
  });

  it("never takes the bank below zero", () => {
    let p = awardSet(on(), { kind: "review", right: 5, of: 10 }, NOW).profile; // +3
    p = awardSet(p, { kind: "review", right: 1, of: 10 }, NOW).profile; // -2
    expect(balanceMs(p, NOW)).toBe(1 * MIN);
    const r = awardSet(p, { kind: "review", right: 0, of: 10 }, NOW);
    expect(r.award?.minutes).toBe(-1);
    expect(balanceMs(r.profile, NOW)).toBe(0);
    expect(balanceMs(awardSet(r.profile, { kind: "review", right: 0, of: 10 }, NOW).profile, NOW)).toBe(0);
  });

  it("pays short sets their share, so stopping early doesn't pay more", () => {
    expect(previewSet(on(), { kind: "review", right: 5, of: 5 }, NOW)).toMatchObject({ tier: "great", minutes: 4 });
    expect(previewSet(on(), { kind: "review", right: 20, of: 20 }, NOW)).toMatchObject({ minutes: 8 });
    expect(previewSet(on(), { kind: "review", right: 1, of: 6 }, NOW)).toMatchObject({ minutes: 0 }); // nothing banked to take
  });

  it("caps the bank", () => {
    let p = on({ earn: { on: true, perSet: 10 } });
    for (let i = 0; i < 6; i++) p = awardSet(p, { kind: "exam", right: 10, of: 10 }, NOW).profile;
    expect(balanceMs(p, NOW)).toBe(MAX_BANK_MIN * MIN);
    expect(previewSet(p, { kind: "exam", right: 10, of: 10 }, NOW)).toMatchObject({ minutes: 0, capped: true });
  });

  it("resets at midnight", () => {
    const p = awardSet(on(), { kind: "review", right: 10, of: 10 }, NOW).profile;
    const tomorrow = new Date(2026, 11, 6, 9, 0);
    expect(balanceMs(p, tomorrow)).toBe(0);
    expect(today(p, tomorrow).sets).toEqual([]);
  });

  it("locks the apps until the daily reviews are done", () => {
    const p = awardSet(on(), { kind: "review", right: 10, of: 10 }, NOW).profile;
    expect(gate(withReviews(p, 4), [dueNotebook], NOW)).toMatchObject({ done: 4, goal: 10, met: false });
    expect(access(withReviews(p, 4), [dueNotebook], NOW)).toBe("locked");
    expect(access(withReviews(p, 10), [dueNotebook], NOW)).toBe("open");
  });

  it("opens the gate when nothing is left to review, so nobody is stuck", () => {
    const p = withReviews(on(), 2);
    expect(gate(p, [], NOW).met).toBe(true);
    expect(access(p, [], NOW)).toBe("empty");
  });

  it("gives one emergency pass a day", () => {
    const p = withReviews(on(), 0);
    const passed = takePass(p, NOW);
    expect(balanceMs(passed, NOW)).toBe(5 * MIN);
    expect(access(passed, [dueNotebook], NOW)).toBe("open");
    expect(takePass(passed, NOW)).toBe(passed);
    expect(access(spend(passed, 5 * MIN, NOW), [dueNotebook], NOW)).toBe("locked");
    expect(takePass(on({ earn: { on: true, pass: false } }), NOW).earnDay).toBeUndefined();
  });

  it("spends and merges time measured on the phone, forward only", () => {
    const p = awardSet(on(), { kind: "review", right: 7, of: 10 }, NOW).profile; // 5 min
    const spent = spend(p, 2 * MIN, NOW);
    expect(balanceMs(spent, NOW)).toBe(3 * MIN);
    expect(balanceMs(spend(p, 99 * MIN, NOW), NOW)).toBe(0);
    const day = dayKey(NOW);
    expect(balanceMs(mergeSpent(spent, day, 4 * MIN, NOW), NOW)).toBe(1 * MIN);
    expect(mergeSpent(spent, day, 1 * MIN, NOW)).toBe(spent);
    expect(mergeSpent(spent, "2026-12-04", 4 * MIN, NOW)).toBe(spent);
    expect(nativeEarn(withReviews(spent, 10), [dueNotebook], NOW)).toMatchObject({ on: true, gateMet: true, earnedMs: 5 * MIN, spentMs: 2 * MIN });
  });

  it("reads minutes plainly", () => {
    expect(minutesText(0)).toBe("0 min");
    expect(minutesText(30_000)).toBe("under a minute");
    expect(minutesText(8 * MIN)).toBe("8 min");
    expect(minutesText(75 * MIN)).toBe("1 h 15 min");
  });
});
