"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Check, Clock, Layers, Shuffle, Sparkles, Target, Zap } from "lucide-react";
import { dueText } from "@/components/study/RecallCard";
import { pickPop, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { nextDue, practiceCounts } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn, dayKey } from "@/lib/util";
import { ArtImage } from "./NotebookArt";
import { QuickQuestion } from "./practice/QuickQuestion";
import { Ring } from "./ui";

/** Today's goal: everything waiting now, plus what's already been done today. */
export function useDailyGoal(notebooks: Notebook[]) {
  const { profile } = useLinkly();
  const c = practiceCounts(notebooks, profile);
  const doneToday = profile.days[dayKey()]?.reviews ?? 0;
  const goal = Math.max(1, c.waiting + doneToday);
  return { waiting: c.waiting, due: c.due, fresh: c.fresh, doneToday, goal, progress: Math.min(1, doneToday / goal) };
}

/** Command-center daily review hero: precision surface, radial accent glow, circular progress ring, and tabular telemetry. */
export function TodayCard({ notebooks, href = "/review" }: { notebooks: Notebook[]; href?: string }) {
  const { waiting, due, fresh, doneToday, goal, progress } = useDailyGoal(notebooks);
  const next = nextDue(notebooks);
  const mins = Math.max(1, Math.round(waiting * 0.4));
  const done = waiting === 0;
  const finished = done && doneToday > 0;
  const ringValue = finished ? 1 : done ? (notebooks.length > 0 ? 1 : 0) : progress;
  const pct = Math.round((finished ? 1 : progress) * 100);
  const accentColor = done ? "var(--hue-accent, #10b981)" : "var(--accent, #7c66dc)";

  return (
    <section
      aria-label="Today"
      data-testid="today"
      data-hue={done ? 1 : 5}
      className="card-hue relative overflow-hidden p-6 sm:p-7"
    >
      {/* Subtle architectural grid aura in top-right corner */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 size-72 rounded-full opacity-35 blur-3xl"
        style={{ background: done ? "var(--hue-glow, rgba(16,185,129,0.22))" : "var(--accent-glow, rgba(124,102,220,0.26))" }}
      />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          {/* Status Eyebrow */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "ui inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[0.75rem] font-medium",
                done
                  ? "border-[color:var(--hue-border,var(--border))] bg-[var(--hue-soft,var(--surface-2))] text-[color:var(--hue-text,var(--good))]"
                  : "border-[color:var(--border-strong)] bg-[var(--accent-soft,var(--surface-2))] text-[color:var(--accent-text,var(--text))]",
              )}
            >
              {done ? (
                <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
              ) : (
                <span className="size-1.5 rounded-full bg-current" aria-hidden />
              )}
              {finished ? "Daily target complete" : done ? "Queue clear" : "Today\u2019s review"}
            </span>
            {!done && (
              <span className="mono inline-flex items-center gap-1 text-[0.75rem] text-muted">
                <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />~{mins} min
              </span>
            )}
          </div>

          {/* Primary Headline */}
          {done ? (
            <>
              <h2 className="mt-3 flex items-center gap-2.5 text-[1.875rem] font-bold tracking-[-0.03em] text-text sm:text-[2.25rem]">
                {finished ? "All done" : "All caught up"}
              </h2>
              <p className="ui mt-1.5 max-w-lg text-[0.9375rem] text-text-2">
                {doneToday > 0 ? `${doneToday} answered today. ` : ""}
                {next
                  ? `Next review ${dueText(next.toISOString())}.`
                  : notebooks.length
                    ? "Every card and concept is on schedule."
                    : "Add notes to build your daily review queue."}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-3 text-[1.875rem] font-bold tracking-[-0.03em] text-text sm:text-[2.375rem]">
                <span className="mono">{waiting}</span> to practise
              </h2>
              <div className="ui mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.875rem] text-text-2">
                {due > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-[var(--accent,var(--ink))]" aria-hidden />
                    <span className="mono font-medium text-text">{due}</span> due now
                  </span>
                )}
                {fresh > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-[var(--hue-accent,#8b5cf6)]" aria-hidden />
                    <span className="mono font-medium text-text">{fresh}</span> new today
                  </span>
                )}
                <span className="text-muted">Spaced repetition scheduled</span>
              </div>
            </>
          )}

          {/* Action Row */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {done ? (
              notebooks.length > 0 && (
                <Link
                  href={href}
                  className="btn-soft ui inline-flex h-11 items-center gap-2 rounded-xl px-5 text-[0.875rem] font-semibold text-text"
                >
                  Practise anyway
                  <ArrowRight className="size-4 text-text-2" strokeWidth={2} aria-hidden />
                </Link>
              )
            ) : (
              <>
                <Link
                  href={href}
                  aria-label={`Start review: ${waiting} waiting`}
                  className="btn-accent ui inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl px-5 text-[0.9375rem] font-semibold transition-transform active:scale-[0.98]"
                >
                  <Zap className="size-4 fill-current" strokeWidth={2} aria-hidden />
                  {doneToday ? "Keep going" : "Start review"}
                  <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden />
                </Link>
                <Link
                  href="/feed"
                  className="btn-soft ui hidden h-11 items-center gap-2 rounded-xl px-4 text-[0.875rem] font-medium text-text-2 hover:text-text sm:inline-flex"
                >
                  <Layers className="size-4" strokeWidth={1.75} aria-hidden />
                  Flashcards
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Right Telemetry Panel: Ring + Precision Counters */}
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-surface-2/55 p-4 backdrop-blur-sm md:shrink-0 md:flex-col md:justify-center md:px-6 md:py-5">
          <Ring
            value={ringValue}
            size={96}
            stroke={7}
            track="var(--surface-3)"
            color={accentColor}
            label={`Daily goal ${pct}% complete`}
          >
            <span className="emblem-hue mb-0.5 flex size-6 items-center justify-center rounded-md">
              <ArtImage art={done ? "brain" : "books"} className="size-3.5" />
            </span>
            <span className="mono text-[1.0625rem] font-bold leading-tight text-text">{pct}%</span>
          </Ring>
          <div className="min-w-0 flex-1 md:text-center">
            <p className="mono text-[0.875rem] font-semibold text-text">
              {doneToday}
              <span className="text-muted">/{goal}</span>
            </p>
            <p className="ui mt-0.5 text-[0.75rem] text-text-2">completed today</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-border pt-2.5 text-left md:min-w-[8.5rem]">
              <div>
                <span className="block text-[0.6875rem] text-muted">Due</span>
                <span className="mono text-[0.8125rem] font-semibold text-text">{due}</span>
              </div>
              <div>
                <span className="block text-[0.6875rem] text-muted">New</span>
                <span className="mono text-[0.8125rem] font-semibold text-text">{fresh}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Daily Goal Progress Hairline */}
      <div className="ui relative mt-6 flex items-center gap-3 border-t border-border pt-4 text-[0.8125rem] text-text-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-text-2">
          <Target className="size-3.5" strokeWidth={2} aria-hidden />
        </span>
        <span
          className="block h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-3"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${doneToday} of ${goal} done today`}
        >
          <span
            className="block h-full rounded-pill transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%`, background: accentColor }}
          />
        </span>
        <span className="mono shrink-0 text-[0.75rem] font-medium text-text-2">
          {doneToday}/{goal} today
        </span>
      </div>
    </section>
  );
}

/** Inline quick-recall card: subtle header pill, streak indicator, and crisp shuffle control. */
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
    <section
      aria-label="Quick question"
      data-testid="question-widget"
      data-hue={5}
      className="card-hue relative overflow-hidden p-5 sm:p-6"
    >
      <div className="ui mb-4 flex items-center gap-2.5 border-b border-border pb-3.5 text-[0.8125rem]">
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-[var(--accent-soft,var(--surface-2))] px-2.5 py-1 text-[0.75rem] font-semibold text-[color:var(--accent-text,var(--text))]">
          <Sparkles className="size-3.5" strokeWidth={2} aria-hidden />
          Quick question
        </span>
        <span className="min-w-0 flex-1 truncate text-text-2">{current.topic}</span>
        {run >= 2 && (
          <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.75rem] font-semibold text-[color:var(--good)]">
            {run} in a row
          </span>
        )}
        <button
          type="button"
          onClick={another}
          aria-label="Another question"
          title="Another question"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text-2 transition-colors hover:border-border-strong hover:bg-surface-3 hover:text-text"
        >
          <Shuffle className="size-3.5" strokeWidth={2} aria-hidden />
        </button>
      </div>
      <QuickQuestion
        key={current.key}
        q={current}
        run={run}
        onAnswered={(right) => setRun((r) => (right ? r + 1 : 0))}
        onNext={another}
        nextLabel="Another"
      />
    </section>
  );
}
