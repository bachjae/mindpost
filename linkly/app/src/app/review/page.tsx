"use client";
// Review: today's questions as a focused keyboard-first sprint. One question at a time, checked on the spot,
// followed by a Fey-style telemetry summary. /review covers every notebook; /review?nb=ID scopes to one.
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Flame, RotateCcw, Target, X, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Confetti } from "@/components/feed/FeedCards";
import { ArtImage } from "@/components/NotebookArt";
import { LessonQuestion } from "@/components/practice/LessonQuestion";
import { buttonClass, Spinner } from "@/components/ui";
import { reviewSet } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn, currentStreak } from "@/lib/util";

const SET = 12;

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <Review />
    </Suspense>
  );
}

function Review() {
  const nbId = useSearchParams().get("nb");
  const [round, setRound] = useState(0);
  return (
    <AppShell focus>
      {/* Mounted once the notebooks are loaded (AppShell waits), so the set is picked from what's really there. */}
      <Lesson key={round} nbId={nbId} onAgain={() => setRound((r) => r + 1)} />
    </AppShell>
  );
}

function Lesson({ nbId, onAgain }: { nbId: string | null; onAgain: () => void }) {
  const { notebooks, profile } = useLinkly();
  const exit = nbId ? `/nb/${nbId}` : "/home";
  // The set is fixed when the lesson starts, so answering (which reschedules items) doesn't reshuffle it.
  const [queue, setQueue] = useState(() => reviewSet(nbId ? notebooks.filter((n) => n.id === nbId) : notebooks, SET));
  // A question answered wrong comes back once at the end of the round, so the round ends on getting it right.
  const [missed, setMissed] = useState<Set<string>>(() => new Set());
  const [at, setAt] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [run, setRun] = useState(0);
  const [stats, setStats] = useState({ right: 0, xp: 0 });

  if (!queue.length) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div data-hue="5" className="emblem-hue flex size-16 items-center justify-center rounded-2xl">
          <ArtImage art="brain" className="size-9" />
        </div>
        <h1 className="mt-5 text-[1.75rem] font-semibold tracking-tight sm:text-[2rem]">Nothing to review yet</h1>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">
          Questions and flashcards appear here automatically once a notebook has study notes.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/new" className={cn(buttonClass("primary", "lg"), "btn-accent")}>
            Add notes
          </Link>
          <Link href={exit} className={buttonClass("secondary", "lg")}>
            Back
          </Link>
        </div>
      </div>
    );
  }

  const done = at >= queue.length;
  const progress = (at + (answered && !done ? 1 : 0)) / queue.length;

  if (done) {
    const pct = Math.round((stats.right / queue.length) * 100);
    const streak = currentStreak(profile);
    const tiles = [
      { label: "Total XP", value: `+${stats.xp}`, icon: Zap, hue: 0, accent: "text-[#f59e0b]" },
      { label: pct >= 80 ? "Precision" : "Accuracy", value: `${pct}%`, icon: Target, hue: 1, accent: "text-[#10b981]" },
      { label: "Streak", value: `${streak}d`, icon: Flame, hue: 4, accent: "text-[#f97316]" },
    ];
    return (
      <div className="relative mx-auto flex min-h-[78dvh] max-w-xl flex-col items-center justify-center pb-36 pt-6 text-center" data-testid="review-done">
        {pct >= 70 && <Confetti />}
        <div className="card-hue relative w-full overflow-hidden p-7 sm:p-9" data-hue={pct >= 80 ? 1 : 5}>
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl emblem-hue">
            <ArtImage art="books" className="size-8" />
          </div>
          <p className="mono mt-5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-2">
            Session Telemetry
          </p>
          <h1 className="mt-1.5 text-[2rem] font-semibold tracking-tight text-text sm:text-[2.25rem]">
            Review complete!
          </h1>
          <p className="ui mt-1.5 text-[0.9375rem] font-medium text-text-2">
            {stats.right} of {queue.length} right
          </p>

          <ul className="mt-7 grid grid-cols-3 gap-3 text-left">
            {tiles.map(({ label, value, icon: Icon, hue, accent }) => (
              <li key={label} data-hue={hue} className="rounded-2xl border border-border bg-surface-2/60 p-3.5 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="ui text-[0.6875rem] font-medium text-text-2">{label}</span>
                  <Icon className={cn("size-3.5 shrink-0", accent)} strokeWidth={2} aria-hidden="true" />
                </div>
                <p className="mono mt-2 text-[1.375rem] font-semibold leading-none tracking-tight text-text sm:text-[1.5rem]">
                  {value}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/82 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl flex-col-reverse gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
            <button
              type="button"
              onClick={onAgain}
              className="btn-soft ui inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[0.875rem] font-medium text-text-2 hover:text-text"
            >
              <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden="true" />
              Another round
            </button>
            <Link
              href={exit}
              className="btn-accent ui inline-flex h-11 items-center justify-center gap-2 rounded-xl px-7 text-[0.875rem] font-semibold sm:w-44"
            >
              Continue
              <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const q = queue[at];
  return (
    <div className="pb-44">
      <div className="sticky top-0 z-20 -mx-3 flex items-center gap-3.5 border-b border-border/70 bg-bg/80 px-3 pb-3 pt-3 backdrop-blur-xl sm:pt-4">
        <Link
          href={exit}
          aria-label="Close"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
        <div
          className="relative h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-3"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Review progress"
        >
          <div
            className="h-full rounded-pill transition-[width] duration-500 ease-out"
            style={{
              width: `${Math.max(progress * 100, 3)}%`,
              background: "linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 72%, #38bdf8))",
              boxShadow: "0 0 12px var(--accent-glow)",
            }}
          />
        </div>
        {run >= 2 && (
          <span className="mono animate-bump inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-2 py-1 text-[0.75rem] font-semibold text-[#f59e0b]">
            <Flame className="size-3.5 fill-current" aria-hidden="true" />
            {run}
          </span>
        )}
        <span className="mono shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1 text-[0.75rem] font-medium text-text-2">
          {at + 1}/{queue.length}
        </span>
      </div>
      <div className="mx-auto mt-8 max-w-2xl sm:mt-12">
        <LessonQuestion
          key={q.key}
          q={q}
          run={run}
          continueLabel={at === queue.length - 1 ? "Finish" : "Continue"}
          onAnswered={(right, xp) => {
            setAnswered(true);
            setRun((r) => (right ? r + 1 : 0));
            setStats((s) => ({ right: s.right + (right ? 1 : 0), xp: s.xp + xp }));
            if (!right && !missed.has(q.id)) {
              setMissed((m) => new Set(m).add(q.id));
              setQueue((list) => [...list, { ...q, key: `${q.key}-again` }]);
            }
          }}
          onContinue={() => {
            setAnswered(false);
            setAt((i) => i + 1);
          }}
        />
      </div>
    </div>
  );
}
