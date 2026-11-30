// Badges: small marks for things done, worked out from what is already saved (the profile's days, streak and
// points, and the notebooks). Nothing extra is stored, so they can't get out of step with the real numbers.
import { knownShare } from "./srs";
import type { Notebook, Profile } from "./types";
import { levelInfo } from "./xp";

export interface Badge {
  id: string;
  name: string;
  /** What earns it, said plainly. */
  how: string;
  earned: boolean;
  /** How far along, 0..1 (1 when earned). */
  progress: number;
}

export function badges(profile: Profile, notebooks: Notebook[], now = new Date()): Badge[] {
  const days = Object.values(profile.days);
  const answered = days.reduce((n, d) => n + d.reviews, 0);
  const bestDay = Math.max(0, ...days.map((d) => d.reviews));
  const sharp = days.some((d) => d.reviews >= 20 && d.correct / d.reviews >= 0.9);
  const items = notebooks.reduce((n, nb) => n + (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0), 0);
  const known = Math.max(0, ...notebooks.map((nb) => knownShare(nb, now)));
  const level = levelInfo(profile.xp).level;
  const streak = Math.max(profile.longestStreak, profile.streak);
  const upTo = (have: number, need: number) => Math.max(0, Math.min(1, have / need));
  const make = (id: string, name: string, how: string, progress: number): Badge => ({ id, name, how, progress, earned: progress >= 1 });
  return [
    make("first-notes", "First notes", "Make your first notebook", upTo(notebooks.length, 1)),
    make("ten", "Warming up", "Answer 10 questions", upTo(answered, 10)),
    make("hundred", "A hundred in", "Answer 100 questions", upTo(answered, 100)),
    make("big-day", "Big day", "Answer 50 questions in one day", upTo(bestDay, 50)),
    make("sharp", "Sharp", "Get 90% right on a day of 20 or more", sharp ? 1 : upTo(bestDay, 20) * 0.5),
    make("streak-3", "Three in a row", "Study 3 days running", upTo(streak, 3)),
    make("streak-7", "A full week", "Study 7 days running", upTo(streak, 7)),
    make("streak-30", "A month of it", "Study 30 days running", upTo(streak, 30)),
    make("level-3", "Level 3", "Reach level 3", upTo(level - 1, 2)),
    make("level-5", "Level 5", "Reach level 5", upTo(level - 1, 4)),
    make("collector", "Well stocked", "Have 100 cards and questions", upTo(items, 100)),
    make("known", "Got it down", "Know 80% of a notebook", upTo(known, 0.8)),
  ];
}
