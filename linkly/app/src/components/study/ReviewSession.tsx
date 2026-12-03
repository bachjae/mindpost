"use client";
// Written review session: one recall question at a time, due items first, misses loop once at the end.
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { mapQuiz, nextDue, reviewCounts, reviewQueue, type QueueItem } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { Flame } from "@/components/Icon3D";
import { currentStreak } from "@/lib/util";
import { ButtonLink, Label, Ring } from "../ui";
import { MisconceptionCard, RecallCard, dueText, type TutorResult } from "./RecallCard";
import { SessionBar } from "./SessionBar";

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

  const title = nb ? (mapId ? (nb.maps.find((m) => m.id === mapId)?.title ?? nb.title) : nb.title) : "All notebooks";

  if (queue.length === 0) {
    const counts = reviewCounts(scope, profile);
    const next = nextDue(scope);
    const capped = counts.fresh > 0 && counts.freshToday === 0;
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <SessionBar back={back} title={`Review · ${title}`} />
        <div className="card-hue p-6 sm:p-7" data-hue={5}>
          <h1 className="text-[1.625rem] font-semibold tracking-tight">
            {scope.length === 0 || scope.every((n) => n.maps.every((m) => m.links.length === 0)) ? "Nothing to review yet." : "Nothing is due."}
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">
            {scope.length === 0
              ? "Add some notes first."
              : capped
                ? `You've met today's limit for new material, which keeps tomorrow's reviews short. ${next ? `The next review comes due ${dueText(next.toISOString())}.` : ""}`
                : next
                  ? `Everything you've learned is still fresh. The next review comes due ${dueText(next.toISOString())}.`
                  : "Add notes, or connect ideas in a notebook, and they'll show up here."}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {capped && (
              <ButtonLink href={`/session?${nbId ? `nb=${nbId}&` : ""}more=1`} className="btn-accent rounded-xl">
                Learn 5 more anyway
              </ButtonLink>
            )}
            {scope.length === 0 ? (
              <ButtonLink href="/new" className="btn-accent rounded-xl">
                Add notes
              </ButtonLink>
            ) : (
              <ButtonLink href={back} variant={capped ? "secondary" : "primary"} className={!capped ? "btn-accent rounded-xl" : "rounded-xl"}>
                Other ways to study
              </ButtonLink>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (stopped || idx >= queue.length) {
    const next = nextDue(scope);
    const streak = currentStreak(profile);
    const left = reviewQueue(scope, profile).length;
    const pct = stats.done ? Math.round((stats.correct / stats.done) * 100) : 0;
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <SessionBar back={back} title={`Review · ${title}`} />
        <div className="card-hue px-6 pb-7 pt-8 text-center" data-hue={pct >= 70 ? 1 : 5}>
          <div className="flex justify-center">
            <Ring
              value={stats.done ? stats.correct / stats.done : 0}
              size={148}
              stroke={9}
              color={pct >= 70 ? "#10b981" : "var(--accent)"}
              label={`${stats.correct} of ${stats.done} right`}
            >
              <span className="mono text-[2.5rem] font-semibold leading-none tracking-tight">{pct}%</span>
              <span className="ui mt-1 text-[0.75rem] font-medium text-text-2">
                {stats.correct} of {stats.done} right
              </span>
            </Ring>
          </div>
          <h1 className="mt-6 text-[1.625rem] font-semibold leading-tight tracking-tight">
            {left === 0 && !nbId
              ? "Today's goal is done."
              : stats.done && stats.correct === stats.done
                ? "A clean sheet."
                : stats.correct / Math.max(1, stats.done) >= 0.7
                  ? "Strong work."
                  : "Every miss is a lesson."}
          </h1>
          <p className="ui mt-2 text-[0.9375rem] text-text-2">
            {missed.length ? "Misses come back soon." : "Nothing to fix."} {next && !left ? `Next review ${dueText(next.toISOString())}.` : ""}
          </p>
          {streak > 0 && (
            <p className="mono mx-auto mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#f97316]/30 bg-[#f97316]/10 px-3.5 text-[0.8125rem] font-semibold text-[#f97316]">
              <Flame className="size-4 fill-current" strokeWidth={1.75} aria-hidden="true" />
              {streak}-day streak
            </p>
          )}
        </div>
        {missed.length > 0 && (
          <section>
            <Label>Look at again</Label>
            <ul className="sheet mt-2 divide-y divide-border px-5">
              {[...new Set(missed)].map((m) => (
                <li key={m} className="ui py-3 text-[0.875rem] font-medium text-text">
                  {m}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {left > 0 && !mapId && (
            <button
              type="button"
              onClick={onAgain}
              className="btn-accent ui inline-flex h-11 items-center justify-center rounded-xl px-6 text-[0.875rem] font-semibold"
            >
              Keep going ({left} more)
            </button>
          )}
          <ButtonLink href={back} variant={left > 0 && !mapId ? "secondary" : "primary"} className="rounded-xl">
            Done
          </ButtonLink>
          {nb && missed.length > 0 && (
            <ButtonLink href={`/nb/${nb.id}/ask`} variant="ghost" className="rounded-xl">
              Talk through what you missed
            </ButtonLink>
          )}
        </div>
      </div>
    );
  }

  const item = queue[idx];
  const done = (r: TutorResult) => {
    setStats((s) => ({ done: s.done + 1, correct: s.correct + (r.correct ? 1 : 0) }));
    const k = keyOf(item);
    if (!r.correct && !r.removed) {
      if (r.topic) setMissed((m) => [...m, r.topic!]);
      if (!retried.has(k)) {
        retried.add(k);
        setQueue((q) => [...q, item]);
      }
    }
    setIdx((i) => i + 1);
  };

  return (
    <div className="mx-auto max-w-xl">
      <SessionBar back={back} title="Review" value={idx / queue.length} count={`${idx + 1} / ${queue.length}`}>
        {stats.done > 0 && (
          <button
            type="button"
            className="btn-soft ui h-9 shrink-0 rounded-lg px-3.5 text-[0.8125rem] font-medium text-text-2 hover:text-text"
            onClick={() => setStopped(true)}
          >
            Finish
          </button>
        )}
      </SessionBar>
      {item.kind === "link" ? (
        <RecallCard key={`${item.linkId}-${idx}`} nbId={item.notebookId} mapId={item.mapId} linkId={item.linkId} onFinished={done} onSkip={() => setIdx((i) => i + 1)} />
      ) : (
        <MisconceptionCard key={`${item.mythId}-${idx}`} nbId={item.notebookId} mythId={item.mythId} onFinished={done} onSkip={() => setIdx((i) => i + 1)} />
      )}
    </div>
  );
}
