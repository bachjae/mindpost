"use client";
// Review: today's questions, one at a time, checked on the spot. /review covers every notebook; /review?nb=ID one of them.
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "@phosphor-icons/react";
import { AppShell } from "@/components/AppShell";
import { hueFor } from "@/components/Art3D";
import { LessonQuestion } from "@/components/practice/LessonQuestion";
import { Finish, pill, quietPill, Stage, Tally } from "@/components/practice/Stage";
import { SessionBar } from "@/components/study/SessionBar";
import { Skeleton } from "@/components/ui";
import { reviewSet, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";

const SET = 12;

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="px-5 pt-4 sm:px-6">
          <Skeleton kind="session" />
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
      <Stage disc={false}>
        <SessionBar back={exit} title="" />
        <Finish
          icon="brain"
          hue={3}
          title="Nothing to review yet"
          line="Questions appear here once a notebook has its study notes."
          actions={
            <Link href="/new" className={pill}>
              Add notes
            </Link>
          }
        />
      </Stage>
    );
  }

  const done = at >= queue.length;
  const progress = (at + (answered && !done ? 1 : 0)) / queue.length;

  if (done) {
    const pct = stats.right / queue.length;
    const streak = currentStreak(profile);
    return (
      <Stage disc={false} data-testid="review-done">
        <SessionBar back={exit} title="" />
        <Finish
          icon={pct >= 0.7 ? "trophy" : "medal"}
          hue={pct >= 0.7 ? 2 : 3}
          celebrate={pct >= 0.7}
          title={pct === 1 ? "A clean sheet" : "Review complete"}
          line={`${stats.right} of ${queue.length} right`}
          actions={
            <>
              <button type="button" onClick={onAgain} className={quietPill}>
                Another round
              </button>
              <Link href={exit} className={pill}>
                Continue
                <ArrowRight className="size-4" weight="bold" aria-hidden />
              </Link>
            </>
          }
        >
          <p className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Tally icon="bolt">+{stats.xp} XP</Tally>
            {streak > 0 && (
              <Tally icon="flame">
                {streak} {streak === 1 ? "day" : "days"} in a row
              </Tally>
            )}
          </p>
        </Finish>
      </Stage>
    );
  }

  const q = queue[at];
  const nb = notebooks.find((n) => n.id === q.nbId);
  return (
    <Stage hue={nb ? hueFor(nb) : 0} disc={false}>
      <SessionBar narrow back={exit} title="Review" value={progress} count={`${at + 1} of ${queue.length}`} />
      <LessonQuestion
        key={q.key}
        q={q}
        run={run}
        continueLabel={at === queue.length - 1 ? "Finish" : "Continue"}
        missNote={q.key.endsWith("-again") ? undefined : "You’ll get this one again at the end of the round."}
        onAnswered={(right, xp) => {
          setAnswered(true);
          setRun((r) => (right ? r + 1 : 0));
          setStats((s) => ({ right: s.right + (right ? 1 : 0), xp: s.xp + xp }));
          if (!right && !missed.has(q.id)) {
            setMissed((m) => new Set(m).add(q.id));
            // Second try: options in another order, so it's recalled, not remembered by position.
            const again: PopQuestion =
              q.kind === "choice" && q.options.length > 1
                ? { ...q, key: `${q.key}-again`, options: [...q.options.slice(1), q.options[0]], answer: (q.answer - 1 + q.options.length) % q.options.length }
                : { ...q, key: `${q.key}-again` };
            setQueue((list) => [...list, again]);
          }
        }}
        onContinue={() => {
          setAnswered(false);
          setAt((i) => i + 1);
        }}
      />
    </Stage>
  );
}
