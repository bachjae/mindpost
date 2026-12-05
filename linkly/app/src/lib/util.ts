import { nanoid } from "nanoid";
import type { DayStats, Profile } from "./types";
import { XP } from "./xp";

export const uid = (size = 12) => nanoid(size);

export function dayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return dayKey(dt);
}

/** Streak still alive if last study day was today or yesterday. */
export function currentStreak(p: Profile, today = dayKey()): number {
  if (!p.lastStudyDay) return 0;
  if (p.lastStudyDay === today || p.lastStudyDay === addDays(today, -1)) return p.streak;
  return 0;
}

/**
 * Record study activity for today and update the streak. Points come with it: a little for every answer,
 * more for a right one, plus any bonus passed in `xp` (a run of right answers, finishing the day's goal).
 */
export function recordStudy(p: Profile, delta: Partial<DayStats>, today = dayKey()): Profile {
  const prev = p.days[today] ?? { reviews: 0, correct: 0, starsLit: 0, mythsBusted: 0 };
  const earned = (delta.reviews ?? 0) * XP.answer + (delta.correct ?? 0) * XP.right + (delta.xp ?? 0);
  const day: DayStats = {
    xp: (prev.xp ?? 0) + earned,
    reviews: prev.reviews + (delta.reviews ?? 0),
    correct: prev.correct + (delta.correct ?? 0),
    starsLit: prev.starsLit + (delta.starsLit ?? 0),
    mythsBusted: prev.mythsBusted + (delta.mythsBusted ?? 0),
  };
  let streak = p.streak;
  if (p.lastStudyDay !== today) {
    streak = p.lastStudyDay === addDays(today, -1) ? p.streak + 1 : 1;
  }
  // Keep the last 60 days only.
  const cutoff = addDays(today, -60);
  const days: Record<string, DayStats> = {};
  for (const [k, v] of Object.entries(p.days)) if (k >= cutoff) days[k] = v;
  days[today] = day;
  return { ...p, days, streak, longestStreak: Math.max(p.longestStreak, streak), lastStudyDay: today, xp: (p.xp ?? 0) + earned };
}

export function weekStats(p: Profile, today = dayKey()) {
  let reviews = 0,
    starsLit = 0,
    mythsBusted = 0,
    activeDays = 0;
  const dots: { key: string; active: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const k = addDays(today, -i);
    const d = p.days[k];
    dots.push({ key: k, active: !!d && d.reviews > 0 });
    if (d) {
      reviews += d.reviews;
      starsLit += d.starsLit;
      mythsBusted += d.mythsBusted;
      if (d.reviews > 0) activeDays++;
    }
  }
  return { reviews, starsLit, mythsBusted, activeDays, dots };
}

/** Start a lowercase phrase of three words or more with a capital, for display. Leaves "pH", "iPhone" and short terms alone. */
export function asSentence(s: string): string {
  return /^[a-z]+(\s+\S+){2,}/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** A question as shown: curly quotes and apostrophes, and a quoted meaning that starts with a capital. Saved questions keep their old wording. */
/** Typeset plain text for reading: curly apostrophes and curly double quotes. */
export function typeset(s: string): string {
  return s.replace(/(\w)'(\w)/g, "$1’$2").replace(/"([^"\n]+)"/g, "“$1”");
}

export function tidyQuestion(q: string): string {
  const curly = typeset;
  const m = q.match(/^Which term means:?\s*["“](.+)["”]\?$/);
  if (m) return curly(`Which term means “${asSentence(m[1])}”?`);
  return curly(q.replace(/"([^"]+)"/g, "“$1”"));
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/** Find a short passage of the notes containing the quote (case-insensitive). */
export function findInNotes(notes: string, quote: string): number {
  if (!quote) return -1;
  return notes.toLowerCase().indexOf(quote.toLowerCase().slice(0, 80));
}

export const LOW_EFFORT = /^(i\s*(don'?t|do not)\s*know|idk|dunno|no idea|not sure|\?+|pass|skip|nothing|n\/a|i give up)[.!?\s]*$/i;

export function isLowEffort(answer: string): boolean {
  const a = answer.trim();
  return a.length < 3 || LOW_EFFORT.test(a);
}

/** Which of the six highlighters a notebook is marked with (steady for a given id). */
export function hueOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 6;
}
