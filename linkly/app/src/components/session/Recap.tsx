"use client";
import { Flame } from "lucide-react";
import { Lin } from "../Lin";
import { Metro } from "../Metro";
import { Button, ButtonLink, Card } from "../ui";
import { cn, currentStreak, weekStats } from "@/lib/util";
import type { Notebook, Profile } from "@/lib/types";

export interface RecapData {
  reviewed: number;
  correct: number;
  starsLit: number;
  mythsBusted: number;
  mythsSpotted: number;
  seconds: number;
  litBefore: number;
  litAfter: number;
  weak: string[];
  learned: number; // new links made real this session
  removed: number; // ghost links argued away
  test?: boolean;
}

function Tile({ value, label, tone }: { value: string | number; label: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3 text-center">
      <div className={cn("font-display text-3xl", tone)}>{value}</div>
      <div className="text-xs font-semibold text-text-2">{label}</div>
    </div>
  );
}

const DAY = ["S", "M", "T", "W", "T", "F", "S"];

export function Recap({
  data,
  profile,
  notebooks,
  moreToDo,
  onAgain,
  nextLesson,
}: {
  data: RecapData;
  profile: Profile;
  notebooks: Notebook[];
  moreToDo: boolean;
  onAgain: () => void;
  nextLesson?: { href: string; title: string } | null;
}) {
  const week = weekStats(profile);
  const streak = currentStreak(profile);
  const accuracy = data.reviewed ? Math.round((data.correct / data.reviewed) * 100) : 0;
  const minutes = Math.max(1, Math.round(data.seconds / 60));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-5 px-4 py-6" aria-live="polite">
      <Lin mood="celebrate" size={96} />
      <h1 className="font-display text-3xl">{data.test ? "Practice test done!" : "Session complete!"}</h1>
      {data.test ? (
        <div className="grid w-full grid-cols-2 gap-3">
          <Tile value={`${data.correct} / ${data.reviewed}`} label="correct on the first try" tone="text-green" />
          <Tile value={`${accuracy}%`} label="score" tone={accuracy >= 70 ? "text-green" : "text-amber"} />
        </div>
      ) : (
        <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-5">
          <Tile value={`+${data.starsLit}`} label="stations lit" tone="text-line-red" />
          <Tile value={data.learned} label={data.learned === 1 ? "new link" : "new links"} tone="text-primary" />
          <Tile value={data.reviewed} label="reviewed" />
          <Tile value={`${accuracy}%`} label="accuracy" tone="text-green" />
          <Tile value={minutes} label={minutes === 1 ? "minute" : "minutes"} />
        </div>
      )}
      {(data.mythsSpotted > 0 || data.removed > 0) && (
        <p className="text-sm font-semibold text-text-2">
          {data.mythsSpotted > 0 && `${data.mythsBusted} of ${data.mythsSpotted} myth${data.mythsSpotted === 1 ? "" : "s"} busted. `}
          {data.removed > 0 && `You argued ${data.removed} wrong link${data.removed === 1 ? "" : "s"} off the map.`}
        </p>
      )}
      <Card className="w-full">
        <div className="flex items-center gap-3">
          <span className={cn("flex items-center gap-1 text-xl font-extrabold", streak ? "text-amber" : "text-muted")}>
            <Flame className="size-6" aria-hidden /> {streak}
          </span>
          <span className="text-sm font-semibold text-text-2">day streak</span>
          <ul className="ml-auto flex gap-1.5" aria-label="This week">
            {week.dots.map((d, i) => {
              const [y, m, dd] = d.key.split("-").map(Number);
              const today = i === week.dots.length - 1;
              return (
                <li
                  key={d.key}
                  title={d.key}
                  aria-label={`${d.key}${d.active ? ", studied" : ""}${today ? ", today" : ""}`}
                  className={cn(
                    "flex size-7 items-center justify-center rounded-full text-[11px] font-bold",
                    d.active ? "bg-amber text-white" : "bg-surface-2 text-muted",
                    today && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
                  )}
                >
                  {DAY[new Date(y, m - 1, dd).getDay()]}
                </li>
              );
            })}
          </ul>
        </div>
      </Card>
      <Card className="w-full overflow-hidden p-0">
        <div className="p-2">
          <Metro notebooks={notebooks} compact />
        </div>
        <p className="px-4 py-3 text-sm text-text-2">
          Your metro map now: <strong>{data.litAfter}</strong> stations lit (was {data.litBefore}).
        </p>
      </Card>
      {data.weak.length > 0 && (
        <Card className="w-full border-coral/40 bg-coral-soft">
          <div className="text-sm font-bold">Weakest link</div>
          <p className="mt-1 text-sm">
            {data.weak.slice(0, 3).join(", ")}. We&apos;ll bring these back soon.
          </p>
        </Card>
      )}
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        {nextLesson && (
          <ButtonLink href={nextLesson.href} size="lg" autoFocus>
            Learn next: {nextLesson.title}
          </ButtonLink>
        )}
        <ButtonLink href="/home" size="lg" variant={nextLesson ? "secondary" : "primary"} autoFocus={!nextLesson}>
          Done
        </ButtonLink>
        {moreToDo && (
          <Button variant="secondary" size="lg" onClick={onAgain}>
            Keep going
          </Button>
        )}
      </div>
    </div>
  );
}
