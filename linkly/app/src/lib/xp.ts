// Points for studying. Every answer earns a little (showing up counts), right answers earn more,
// and levels come slower as they go up: level 2 at 60 XP, level 3 at 180, level 5 at 600, level 10 at 2,700.
export const XP = { answer: 2, right: 8, goal: 25 } as const;

/** XP needed to reach a level (level 1 = 0). */
export function xpForLevel(level: number): number {
  return 30 * level * (level - 1);
}

export function levelInfo(xp = 0): { level: number; into: number; need: number; progress: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const base = xpForLevel(level);
  const need = xpForLevel(level + 1) - base;
  return { level, into: xp - base, need, progress: (xp - base) / need };
}

/** The XP an answer earns: more for being right, and a little extra as a run of right answers grows. */
export function xpFor(right: boolean, run = 0): number {
  return XP.answer + (right ? XP.right + Math.min(5, Math.max(0, run - 1)) : 0);
}
