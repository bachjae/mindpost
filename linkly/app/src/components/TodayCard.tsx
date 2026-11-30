"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Check, Shuffle, Target } from "lucide-react";
import { dueText } from "@/components/study/RecallCard";
import { pickPop, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, practiceCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn, dayKey } from "@/lib/util";
import { ArtImage } from "./NotebookArt";
import { QuickQuestion } from "./practice/QuickQuestion";

/** Today's goal: everything waiting now, plus what's already been done today. */
export function useDailyGoal(notebooks: Notebook[]) {
  const { profile } = useLinkly();
  const c = practiceCounts(notebooks, profile);
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const goal = Math.max(1, c.waiting + doneToday);
  return { waiting: c.waiting, due: c.due, fresh: c.fresh, doneToday, goal, progress: Math.min(1, doneToday / goal) };
}

/** Today's review as the big card on Home: what's waiting, the button to start, and the day's goal filling up. */
export function TodayCard({ notebooks, href = "/review" }: { notebooks: Notebook[]; href?: string }) {
  const { waiting, due, fresh, doneToday, goal, progress } = useDailyGoal(notebooks);
  const next = nextDue(notebooks);
  const mins = Math.max(1, Math.round(waiting * 0.4));
  const done = waiting === 0;
  const finished = done && doneToday > 0;
  const pct = Math.round((finished ? 1 : progress) * 100);

  return (
    <section aria-label="Today" data-testid="today" className={cn("relative overflow-hidden rounded-card p-6 sm:p-8", finished || done ? "bg-nb-1" : "bg-nb-5")}>
      <ArtImage art={done ? "brain" : "books"} className="absolute -right-4 top-5 size-28 sm:right-6 sm:top-1/2 sm:size-48 sm:-translate-y-1/2" />
      <div className="relative sm:max-w-md">
        <p className="ui text-[0.875rem] font-semibold text-ink/60">Today&apos;s review</p>
        {done ? (
          <>
            <h2 className="mt-2 flex items-center gap-2.5 text-[1.875rem] text-ink sm:text-[2.5rem]">
              {finished && (
                <span className="animate-check flex size-9 shrink-0 items-center justify-center rounded-pill bg-ink text-on-primary">
                  <Check className="size-5" strokeWidth={3} aria-hidden />
                </span>
              )}
              {finished ? "All done" : "All caught up"}
            </h2>
            <p className="ui mt-2 text-[0.9375rem] font-medium text-ink/65">
              {doneToday > 0 ? `${doneToday} answered today. ` : ""}
              {next ? `Next review ${dueText(next.toISOString())}.` : notebooks.length ? "Nothing is due." : "Add notes to get going."}
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-2 max-w-[70%] text-[1.875rem] tabular-nums text-ink sm:max-w-none sm:text-[2.5rem]">{waiting} to practise</h2>
            <p className="ui mt-2 text-[0.9375rem] font-medium text-ink/65">{[due ? `${due} due` : "", fresh ? `${fresh} new` : "", `about ${mins} min`].filter(Boolean).join(" \u00b7 ")}</p>
          </>
        )}
        <div className="mt-6 flex items-center gap-2">
          {done ? (
            notebooks.length > 0 && (
              <Link href={href} className="ui inline-flex h-12 items-center gap-2 rounded-pill bg-surface/70 px-6 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-surface">
                Practise anyway
              </Link>
            )
          ) : (
            <>
              <Link href={href} aria-label={`Start review: ${waiting} waiting`} className="ui inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-pill bg-ink px-6 text-[0.9375rem] font-semibold text-on-primary transition-transform active:scale-[0.98]">
                {doneToday ? "Keep going" : "Start review"}
              </Link>
              <Link href={href} tabIndex={-1} aria-hidden className="hidden size-12 items-center justify-center rounded-pill bg-ink text-on-primary transition-transform active:scale-95 sm:flex">
                <ArrowRight className="size-5" strokeWidth={2.25} />
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="ui relative mt-7 flex items-center gap-3 text-[0.8125rem] font-semibold text-ink/70">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-pill bg-surface/70">
          <Target className="size-4" strokeWidth={2.25} aria-hidden />
        </span>
        <span className="block h-2.5 max-w-xs flex-1 overflow-hidden rounded-pill bg-surface/60" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${doneToday} of ${goal} done today`}>
          <span className="block h-full rounded-pill bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </span>
        <span className="shrink-0 tabular-nums">
          {doneToday}/{goal} today
        </span>
      </div>
    </section>
  );
}

/** One question from your notes, right on the page: answer it, get another. */
export function QuestionWidget({ notebooks }: { notebooks: Notebook[] }) {
  // Recently asked questions aren't asked again straight away.
  const asked = useRef<string[]>([]);
  const [q, setQ] = useState<PopQuestion | null>(() => pickPop(notebooks));
  const another = () => {
    if (q) asked.current.push(q.key);
    setQ(pickPop(notebooks, Math.random, new Set(asked.current.slice(-10))));
  };
  const [run, setRun] = useState(0);
  // The first questions may not exist yet when the page opens (a notebook still being made).
  const current = q ?? (notebooks.some((n) => n.quiz?.length || n.flashcards?.length) ? pickPop(notebooks) : null);
  if (!current) return null;
  return (
    <section aria-label="Quick question" className="sheet p-5" data-testid="question-widget">
      <div className="ui mb-3 flex items-center gap-2 text-[0.8125rem]">
        <span className="font-medium text-text">Quick question</span>
        <span className="min-w-0 flex-1 truncate text-text-2">{current.topic}</span>
        <button type="button" onClick={another} aria-label="Another question" title="Another question" className="flex size-9 items-center justify-center rounded-pill text-text-2 hover:bg-surface-2 hover:text-text">
          <Shuffle className="size-4" aria-hidden />
        </button>
      </div>
      <QuickQuestion key={current.key} q={current} run={run} onAnswered={(right) => setRun((r) => (right ? r + 1 : 0))} onNext={another} nextLabel="Another" />
    </section>
  );
}
