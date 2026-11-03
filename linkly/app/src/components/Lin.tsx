"use client";
// Lin (and Ky) wrappers. Screens say who is talking and how they feel; Buddy draws them.
import { Buddy, type BuddyMood } from "./Buddy";

export type LinMood = BuddyMood | "celebrate" | "curious";

function toMood(m: LinMood): BuddyMood {
  if (m === "celebrate") return "cheer";
  if (m === "curious") return "happy";
  return m;
}

/** Lin, the blue buddy who asks the questions. */
export function Lin({ mood = "happy", size = 64, className, title, delay }: { mood?: LinMood; size?: number; className?: string; title?: string; delay?: number }) {
  return <Buddy who="lin" mood={toMood(mood)} size={size} className={className} title={title} delay={delay} />;
}

/** Ky, the yellow buddy who cheers. */
export function Ky({ mood = "happy", size = 64, className, title, delay }: { mood?: LinMood; size?: number; className?: string; title?: string; delay?: number }) {
  return <Buddy who="ky" mood={toMood(mood)} size={size} className={className} title={title} delay={delay} />;
}

/** Lin and Ky together, head rings hooked. */
export function LinKy({ mood = "happy", moodKy, size = 120, className, title, delay }: { mood?: LinMood; moodKy?: LinMood; size?: number; className?: string; title?: string; delay?: number }) {
  return <Buddy who="duo" mood={toMood(mood)} moodKy={moodKy ? toMood(moodKy) : undefined} size={size} className={className} title={title} delay={delay} />;
}
