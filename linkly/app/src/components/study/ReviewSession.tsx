"use client";
// Written review session: one recall question at a time, due items first, misses loop once at the end.
import Link from "next/link";
import { useRef, useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { mapQuiz, nextDue, reviewCounts, reviewQueue, type QueueItem } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { hueFor } from "../Art3D";
import { cn, currentStreak } from "@/lib/util";
import { Finish, pill, quietPill, Stage, Tally, textButton } from "../practice/Stage";
import { MisconceptionCard, RecallCard, dueText, type TutorResult } from "./RecallCard";
import { SessionBar } from "./SessionBar";
import { SetReward } from "../EarnedTime";

const keyOf = (i: QueueItem) => (i.kind === "link" ? i.linkId : i.mythId);

export function ReviewSession({ nbId, mapId, more }: { nbId?: string; mapId?: string; more?: boolean }) {
  const [round, setRound] = useState(0);
  return <Run key={round} nbId={nbId} mapId={mapId} more={more} onAgain={() => setRound((r) => r + 1)} />;
}

function Run({ nbId, mapId, more, onAgain }: { nbId?: string; mapId?: string; more?: boolean; onAgain: () => void }) {
  const { notebooks, profile } = useLinkly();
  const scope: Notebook[] = nbId ? notebooks.filter((n) => n.id === nbId) : notebooks;
  const nb = nbId ? scope[0] : undefined;
  const back = nb ? `/nb/${nb.id}/study` : "/home";
  const [queue, setQueue] = useState<QueueItem[]>(() => (nb && mapId ? mapQuiz(nb, mapId) : reviewQueue(scope, profile, { more })));
  const [idx, setIdx] = useState(0);
  const [retried] = useState(() => new Set<string>());
  const [stats, setStats] = useState({ done: 0, correct: 0 });
  const [missed, setMissed] = useState<string[]>([]);
  const [stopped, setStopped] = useState(false);
  const countedAt = useRef(-1);

  if (queue.length === 0) {
    const counts = reviewCounts(scope, profile);
    const next = nextDue(scope);
    const capped = counts.fresh > 0 && counts.freshToday === 0;
    const bare = scope.length === 0 || scope.every((n) => n.maps.every((m) => m.links.length === 0));
    return (
      <Stage disc={false}>
        <SessionBar back={back} title="" />
        <Finish
          icon={bare ? "brain" : "medal"}
          hue={bare ? 3 : 1}
          title={bare ? "Nothing to review yet" : "Nothing is due"}
          line={
            scope.length === 0
              ? "Add some notes first."
              : capped
                ? `You've met today's limit for new material, which keeps tomorrow's reviews short. ${next ? `The next review comes due ${dueText(next.toISOString())}.` : ""}`
                : next
                  ? `The next review comes due ${dueText(next.toISOString())}.`
                  : "Add notes, or connect ideas in a notebook, and they’ll show up here."
          }
          actions={
            scope.length === 0 ? (
              <Link href="/new" className={pill}>
                Add notes
              </Link>
            ) : (
              <>
                <Link href={back} className={capped ? quietPill : pill}>
                  Other ways to study
                </Link>
                {capped && (
                  <Link href={`/session?${nbId ? `nb=${nbId}&` : ""}more=1`} className={pill}>
                    Learn 5 more anyway
                  </Link>
                )}
              </>
            )
          }
        />
      </Stage>
    );
  }

  if (stopped || idx >= queue.length) {
    const next = nextDue(scope);
    const streak = currentStreak(profile);
    const left = reviewQueue(scope, profile).length;
    const share = stats.done ? stats.correct / stats.done : 0;
    const again = [...new Set(missed)];
    const more = left > 0 && !mapId;
    return (
      <Stage disc={false}>
        <SessionBar back={back} title="" />
        <Finish
          icon={share >= 0.7 ? "trophy" : "medal"}
          hue={share >= 0.7 ? 2 : 3}
          celebrate={share >= 0.7}
          title={left === 0 && !nbId ? "Today’s goal is done" : stats.done && stats.correct === stats.done ? "A clean sheet" : share >= 0.7 ? "Strong work" : "Every miss is a lesson"}
          line={`${stats.correct} of ${stats.done} right.${next && !left ? ` Next review ${dueText(next.toISOString())}.` : ""}`}
          actions={
            <>
              <Link href={back} className={more ? quietPill : pill}>
                Done
              </Link>
              {more && (
                <button type="button" onClick={onAgain} className={pill}>
                  Keep going ({left} more)
                </button>
              )}
            </>
          }
        >
          <SetReward result={stats.done ? { kind: "review", right: stats.correct, of: stats.done, cleared: left === 0 } : null} />
          {streak > 0 && (
            <p className="mt-4 flex justify-center">
              <Tally icon="flame">
                {streak} {streak === 1 ? "day" : "days"} in a row
              </Tally>
            </p>
          )}
          {again.length > 0 && (
            <div className="mx-auto mt-5 max-w-md border-t border-border pt-4 text-[0.9375rem]">
              <p className="text-text-2">Coming back soon</p>
              <ul className="mt-1.5 space-y-1">
                {again.slice(0, 3).map((m) => (
                  <li key={m} className="line-clamp-1" title={m}>
                    {m}
                  </li>
                ))}
              </ul>
              {again.length > 3 && (
                <details className="mt-1">
                  <summary className="cursor-pointer py-1.5 text-[0.875rem] text-text-2">{again.length - 3} more</summary>
                  <ul className="mt-1 space-y-1">
                    {again.slice(3).map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </details>
              )}
              {nb && (
                <Link href={`/nb/${nb.id}/ask`} className={cn(textButton, "mt-1")}>
                  Talk through what you missed
                </Link>
              )}
            </div>
          )}
        </Finish>
      </Stage>
    );
  }

  const item = queue[idx];
  const itemNb = notebooks.find((n) => n.id === item.notebookId);
  // Counted when marked, not on Continue, so Finish right after an answer still counts it.
  const counted = (r: TutorResult) => {
    if (countedAt.current === idx) return;
    countedAt.current = idx;
    setStats((s) => ({ done: s.done + 1, correct: s.correct + (r.correct ? 1 : 0) }));
    if (!r.correct && !r.removed && r.topic) setMissed((m) => [...m, r.topic!]);
  };
  const done = (r: TutorResult) => {
    counted(r);
    const k = keyOf(item);
    if (!r.correct && !r.removed) {
      if (!retried.has(k)) {
        retried.add(k);
        setQueue((q) => [...q, item]);
      }
    }
    setIdx((i) => i + 1);
  };

  return (
    <Stage hue={itemNb ? hueFor(itemNb) : 0}>
      <SessionBar back={back} title={nbId ? "Write it out" : "Review"} value={idx / queue.length} count={`${idx + 1} of ${queue.length}`}>
        {stats.done > 0 && (
          <button
            type="button"
            className={cn(textButton, "-mx-2")}
            onClick={() => setStopped(true)}
          >
            Finish
          </button>
        )}
      </SessionBar>
      {item.kind === "link" ? (
        <RecallCard key={`${item.linkId}-${idx}`} nbId={item.notebookId} mapId={item.mapId} linkId={item.linkId} onFinished={done} onMarked={counted} onSkip={() => setIdx((i) => i + 1)} />
      ) : (
        <MisconceptionCard key={`${item.mythId}-${idx}`} nbId={item.notebookId} mythId={item.mythId} onFinished={done} onMarked={counted} onSkip={() => setIdx((i) => i + 1)} />
      )}
    </Stage>
  );
}
