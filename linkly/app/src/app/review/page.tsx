"use client";
// Review: today's questions as one short lesson. A set of about a dozen, one at a time, each checked on the spot,
// then a results screen. /review covers every notebook; /review?nb=ID one notebook.
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flame, Target, X, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Confetti } from "@/components/feed/FeedCards";
import { ArtImage } from "@/components/NotebookArt";
import { LessonQuestion } from "@/components/practice/LessonQuestion";
import { buttonClass, Spinner } from "@/components/ui";
import { reviewSet } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";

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
      <div className="flex min-h-[70dvh] flex-col items-center justify-center text-center">
        <ArtImage art="brain" className="size-36" />
        <h1 className="mt-4 text-[1.75rem] sm:text-[2.25rem]">Nothing to review yet</h1>
        <p className="mt-2 max-w-sm text-text-2">Questions and cards appear here once a notebook has study notes. Add notes, or open a notebook and make its quiz.</p>
        <div className="mt-7 flex gap-3">
          <Link href="/new" className={buttonClass("primary", "lg")}>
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
      { label: "Total XP", value: String(stats.xp), icon: Zap, color: "#ffc800" },
      { label: pct >= 80 ? "Amazing" : "Accuracy", value: `${pct}%`, icon: Target, color: "#58cc02" },
      { label: "Streak", value: `${streak}`, icon: Flame, color: "#ff9600" },
    ];
    return (
      <div className="relative flex min-h-[80dvh] flex-col items-center justify-center pb-40 text-center" data-testid="review-done">
        {pct >= 70 && <Confetti />}
        <ArtImage art="books" className="size-40" />
        <h1 className="mt-2 text-[2rem] text-[#ffb100] sm:text-[2.5rem]">Review complete!</h1>
        <p className="ui mt-2 font-semibold text-text-2">
          {stats.right} of {queue.length} right
        </p>
        <ul className="mt-8 grid w-full max-w-md grid-cols-3 gap-3">
          {tiles.map(({ label, value, icon: Icon, color }) => (
            <li key={label} className="overflow-hidden rounded-2xl border-2" style={{ borderColor: color, background: color }}>
              <p className="ui py-1 text-[0.6875rem] font-extrabold uppercase tracking-wider text-white">{label}</p>
              <p className="ui flex items-center justify-center gap-1.5 rounded-xl bg-surface py-4 text-[1.25rem] font-extrabold tabular-nums" style={{ color }}>
                <Icon className="size-5" strokeWidth={2.5} aria-hidden /> {value}
              </p>
            </li>
          ))}
        </ul>
        <div className="fixed inset-x-0 bottom-0 border-t-2 border-border bg-surface pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-3xl flex-col-reverse gap-3 px-5 py-5 sm:flex-row sm:justify-between sm:px-6 sm:py-7">
            <button type="button" onClick={onAgain} className="btn-duo-quiet ui h-12 px-6 text-[0.875rem]">
              Another round
            </button>
            <Link href={exit} className="btn-duo ui flex h-12 items-center justify-center px-8 text-[0.9375rem] sm:w-44">
              Continue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const q = queue[at];
  return (
    <div className="pb-48">
      <div className="flex items-center gap-4 pt-2 sm:pt-4">
        <Link href={exit} aria-label="Close" className="flex size-10 shrink-0 items-center justify-center rounded-pill text-muted transition-colors hover:bg-surface hover:text-text">
          <X className="size-6" strokeWidth={2.5} aria-hidden />
        </Link>
        <div className="relative h-4 flex-1 overflow-hidden rounded-pill bg-surface-3" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Review progress">
          <div className="h-full rounded-pill bg-duo transition-[width] duration-500 ease-out" style={{ width: `${Math.max(progress * 100, 3)}%` }}>
            <div className="mx-2 mt-1 h-1 rounded-pill bg-white/30" />
          </div>
        </div>
        <span className="ui shrink-0 text-[0.875rem] font-bold tabular-nums text-muted">
          {at + 1}/{queue.length}
        </span>
      </div>
      <div className="mx-auto mt-10 max-w-2xl sm:mt-14">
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
