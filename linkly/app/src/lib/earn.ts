// Earned scroll time: the scroll guard's reward rules.
//
// - Distracting apps stay locked each day until the daily reviews are done.
// - Each finished study set earns minutes; the better the score, the more minutes.
//   A poor set earns nothing and, if the student keeps "Poor sets cost minutes" on, takes a little back.
// - Using a locked app spends the minutes. The bank resets at midnight and holds at most MAX_BANK_MIN.
// - Studying itself is never locked or limited, and one short emergency pass a day is on by default.
//
// Design references (read, not copied): TimeLimit (usage-stats polling + "extra time" as a bonus),
// Curbox (timed unlocks and unlock limits), Nudge (daily budgets, hard block vs. a delay).
import { countDueCards, reviewCounts } from "./srs";
import type { Notebook, Profile } from "./types";
import { dayKey } from "./util";

export type SetKind = "review" | "exam" | "lesson";

export interface EarnSettings {
  /** Lock the distracting apps until today's reviews are done, and pay for time with study. */
  on: boolean;
  /** Answers needed each day before the apps open. */
  dailyReviews: number;
  /** Minutes a solid set (70 to 89%) earns. The other tiers scale from this. */
  perSet: number;
  /** A set under 50% takes minutes back (never below zero). Off: it just earns nothing. */
  penalty: boolean;
  /** One 5-minute emergency pass a day, even while locked. */
  pass: boolean;
}

export interface EarnEntry {
  at: string;
  kind: SetKind;
  right: number;
  of: number;
  /** Minutes added (negative when a poor set cost minutes). */
  minutes: number;
}

/** Today's earned-time ledger. Rolled over at local midnight. */
export interface EarnDay {
  day: string;
  /** Minutes earned today (sets, minus penalties, plus the pass), in ms. */
  earnedMs: number;
  /** Time spent in the locked apps today, in ms. */
  spentMs: number;
  passUsed?: boolean;
  sets: EarnEntry[];
}

export const DEFAULT_EARN: EarnSettings = { on: false, dailyReviews: 10, perSet: 5, penalty: true, pass: true };
export const DAILY_REVIEW_OPTIONS = [5, 10, 15, 20, 30] as const;
export const PER_SET_OPTIONS = [3, 5, 10] as const;
/** The bank never holds more than this, so one long evening of study can't buy a whole night. */
export const MAX_BANK_MIN = 60;
/** A set needs at least this many answers to earn, unless it cleared everything that was due. */
export const MIN_SET = 5;
/** A full set. Shorter ones earn their share, so stopping every five answers doesn't pay more. */
export const FULL_SET = 10;
export const PASS_MIN = 5;
const MIN = 60_000;
const MAX_LOG = 20;

export function earnSettings(p: Pick<Profile, "earn">): EarnSettings {
  return { ...DEFAULT_EARN, ...(p.earn ?? {}) };
}

export type Tier = "great" | "good" | "fair" | "poor";

/** Score bands, best first. `factor` multiplies the per-set minutes. */
export const TIERS: { tier: Tier; min: number; label: string; factor: number }[] = [
  { tier: "great", min: 0.9, label: "90% or more", factor: 1.6 },
  { tier: "good", min: 0.7, label: "70 to 89%", factor: 1 },
  { tier: "fair", min: 0.5, label: "50 to 69%", factor: 0.6 },
  { tier: "poor", min: 0, label: "Under 50%", factor: 0 },
];

export function tierFor(right: number, of: number): Tier {
  const share = of > 0 ? right / of : 0;
  return (TIERS.find((t) => share >= t.min - 1e-9) ?? TIERS[TIERS.length - 1]).tier;
}

/** Minutes a set in this tier earns (negative: minutes taken back). */
export function tierMinutes(tier: Tier, s: EarnSettings): number {
  if (tier === "poor") return s.penalty ? -Math.max(1, Math.round(s.perSet * 0.4)) : 0;
  const t = TIERS.find((x) => x.tier === tier)!;
  return Math.max(1, Math.round(s.perSet * t.factor));
}

export function today(p: Pick<Profile, "earnDay">, now = new Date()): EarnDay {
  const key = dayKey(now);
  const d = p.earnDay;
  return d && d.day === key ? d : { day: key, earnedMs: 0, spentMs: 0, sets: [] };
}

/** Minutes left to spend, in ms. */
export function balanceMs(p: Pick<Profile, "earnDay">, now = new Date()): number {
  const d = today(p, now);
  return Math.max(0, d.earnedMs - d.spentMs);
}

export function minutesText(ms: number): string {
  const m = Math.floor(ms / MIN);
  if (m >= 60) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
  if (m >= 1) return `${m} min`;
  return ms > 0 ? "under a minute" : "0 min";
}

export interface Gate {
  done: number;
  goal: number;
  /** Reviews or flashcards still waiting right now. */
  waiting: number;
  met: boolean;
}

/**
 * The daily lock. It opens once today's answers reach the goal, or once nothing is left to review
 * (so a student with fewer items due than the goal is never stuck).
 */
export function gate(p: Profile, notebooks: Notebook[], now = new Date()): Gate {
  const s = earnSettings(p);
  const done = p.days[dayKey(now)]?.reviews ?? 0;
  const c = reviewCounts(notebooks, p, now);
  const waiting = c.due + c.freshToday + countDueCards(notebooks, now);
  return { done, goal: s.dailyReviews, waiting, met: done >= s.dailyReviews || waiting === 0 };
}

export type Access = "off" | "locked" | "empty" | "open";

/** Whether the distracting apps are usable right now. */
export function access(p: Profile, notebooks: Notebook[], now = new Date()): Access {
  if (!earnSettings(p).on) return "off";
  const d = today(p, now);
  const open = gate(p, notebooks, now).met || (d.passUsed && balanceMs(p, now) > 0);
  if (!open) return "locked";
  return balanceMs(p, now) > 0 ? "open" : "empty";
}

export interface SetResult {
  kind: SetKind;
  right: number;
  of: number;
  /** The set covered everything that was waiting (counts even if under MIN_SET answers). */
  cleared?: boolean;
}

export interface Award {
  tier: Tier;
  /** Minutes actually added to (or taken from) the bank, rounded for showing. */
  minutes: number;
  /** The exact change to the bank. */
  ms: number;
  /** The set was too short to count. */
  tooShort?: boolean;
  /** The bank was full, so some minutes were left out. */
  capped?: boolean;
}

/** What a finished set is worth. Pure: use `awardSet` to apply it. */
export function previewSet(p: Profile, r: SetResult, now = new Date()): Award | null {
  const s = earnSettings(p);
  if (!s.on) return null;
  const tier = tierFor(r.right, r.of);
  if (r.of < MIN_SET && !r.cleared) return { tier, minutes: 0, ms: 0, tooShort: true };
  const share = r.cleared ? 1 : Math.min(1, r.of / FULL_SET);
  const base = tierMinutes(tier, s);
  const want = (base === 0 ? 0 : Math.sign(base) * Math.max(1, Math.round(Math.abs(base) * share))) * MIN;
  const d = today(p, now);
  const bal = Math.max(0, d.earnedMs - d.spentMs);
  if (want >= 0) {
    const room = Math.max(0, MAX_BANK_MIN * MIN - bal);
    const add = Math.min(want, room);
    return { tier, minutes: Math.round(add / MIN), ms: add, capped: add < want };
  }
  // A penalty never takes the bank below zero.
  const take = Math.min(-want, bal);
  return { tier, minutes: take > 0 ? -Math.max(1, Math.round(take / MIN)) : 0, ms: -take };
}

/** Add a finished set's minutes to today's bank. */
export function awardSet(p: Profile, r: SetResult, now = new Date()): { profile: Profile; award: Award | null } {
  const award = previewSet(p, r, now);
  if (!award || award.tooShort) return { profile: p, award };
  const d = today(p, now);
  const entry: EarnEntry = { at: now.toISOString(), kind: r.kind, right: r.right, of: r.of, minutes: award.minutes };
  const next: EarnDay = { ...d, earnedMs: d.earnedMs + award.ms, sets: [...d.sets, entry].slice(-MAX_LOG) };
  return { profile: { ...p, earnDay: next }, award };
}

/** Use today's emergency pass: 5 minutes, once a day, even while locked. */
export function takePass(p: Profile, now = new Date()): Profile {
  const s = earnSettings(p);
  const d = today(p, now);
  if (!s.on || !s.pass || d.passUsed) return p;
  return { ...p, earnDay: { ...d, passUsed: true, earnedMs: Math.max(d.earnedMs, d.spentMs) + PASS_MIN * MIN } };
}

/** Spend time from the bank (the web version, where the student says how long they'll take). */
export function spend(p: Profile, ms: number, now = new Date()): Profile {
  const d = today(p, now);
  const take = Math.min(Math.max(0, ms), Math.max(0, d.earnedMs - d.spentMs));
  return take > 0 ? { ...p, earnDay: { ...d, spentMs: d.spentMs + take } } : p;
}

/** Take the time the Android app measured. Only ever moves spent time forward, for the same day. */
export function mergeSpent(p: Profile, day: string, spentMs: number, now = new Date()): Profile {
  const d = today(p, now);
  if (day !== d.day || !(spentMs > d.spentMs)) return p;
  return { ...p, earnDay: { ...d, spentMs: Math.min(spentMs, Math.max(d.earnedMs, d.spentMs)) } };
}

/** What the Android app's watcher needs: whether it is on, the day's gate, and the bank. */
export function nativeEarn(p: Profile, notebooks: Notebook[], now = new Date()) {
  const s = earnSettings(p);
  const d = today(p, now);
  return { on: s.on, day: d.day, gateMet: gate(p, notebooks, now).met || !!d.passUsed, earnedMs: d.earnedMs, spentMs: d.spentMs };
}
