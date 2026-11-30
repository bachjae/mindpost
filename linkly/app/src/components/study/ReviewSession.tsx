"use client";
// Review: one recall question at a time, due items first, misses come round once more before the end.
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { mapQuiz, nextDue, reviewCounts, reviewQueue, type QueueItem } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { Flame } from "lucide-react";
import { currentStreak } from "@/lib/util";
import { Button, ButtonLink, Label, Ring } from "../ui";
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
  // Built once on mount (the shell only renders this when the store is ready).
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
        <h1 className="text-[1.75rem]">{scope.length === 0 || scope.every((n) => n.maps.every((m) => m.links.length === 0)) ? "Nothing to review yet." : "Nothing is due."}</h1>
        <p className="text-text-2">
          {scope.length === 0
            ? "Add some notes first."
            : capped
              ? `You've met today's limit for new material, which keeps tomorrow's reviews short. ${next ? `The next review comes due ${dueText(next.toISOString())}.` : ""}`
              : next
                ? `Everything you've learned is still fresh. The next review comes due ${dueText(next.toISOString())}.`
                : "Add notes, or connect ideas in a notebook, and they'll show up here."}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          {capped && <ButtonLink href={`/session?${nbId ? `nb=${nbId}&` : ""}more=1`}>Learn 5 more anyway</ButtonLink>}
          {scope.length === 0 ? <ButtonLink href="/new">Add notes</ButtonLink> : <ButtonLink href={back} variant={capped ? "secondary" : "primary"}>Other ways to study</ButtonLink>}
        </div>
      </div>
    );
  }

  if (stopped || idx >= queue.length) {
    const next = nextDue(scope);
    const streak = currentStreak(profile);
    const left = reviewQueue(scope, profile).length;
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <SessionBar back={back} title={`Review · ${title}`} />
        <div className="sheet px-6 pb-7 pt-8 text-center">
          <div className="flex justify-center">
            <Ring value={stats.done ? stats.correct / stats.done : 0} size={156} stroke={10} label={`${stats.correct} of ${stats.done} right`}>
              <span className="font-display text-[3rem] font-normal leading-none tabular-nums">{stats.done ? Math.round((stats.correct / stats.done) * 100) : 0}%</span>
              <span className="ui mt-1 text-[0.8125rem] text-text-2">
                {stats.correct} of {stats.done} right
              </span>
            </Ring>
          </div>
          <h1 className="mt-6 text-[1.75rem] leading-tight">{left === 0 && !nbId ? "Today's goal is done." : stats.done && stats.correct === stats.done ? "A clean sheet." : stats.correct / Math.max(1, stats.done) >= 0.7 ? "Strong work." : "Every miss is a lesson."}</h1>
          <p className="ui mt-2 text-[0.9375rem] text-text-2">
            {missed.length ? "Misses come back soon." : "Nothing to fix."} {next && !left ? `Next review ${dueText(next.toISOString())}.` : ""}
          </p>
          {streak > 0 && (
            <p className="ui mx-auto mt-5 flex h-10 w-fit items-center gap-2 rounded-pill bg-hl-orange px-4 text-[0.9375rem] font-medium text-ink">
              <Flame className="size-4 fill-current" strokeWidth={1.75} aria-hidden />
              {streak}-day streak
            </p>
          )}
        </div>
        {missed.length > 0 && (
          <section>
            <Label>Look at again</Label>
            <ul className="sheet mt-2 divide-y divide-border px-5">
              {[...new Set(missed)].map((m) => (
                <li key={m} className="ui py-3 text-[0.9375rem] font-medium">
                  {m}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {left > 0 && !mapId && <Button variant="duo" size="lg" onClick={onAgain}>Keep going ({left} more)</Button>}
          <ButtonLink href={back} variant={left > 0 && !mapId ? "secondary" : "primary"}>
            Done
          </ButtonLink>
          {nb && missed.length > 0 && (
            <ButtonLink href={`/nb/${nb.id}/ask`} variant="ghost">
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
      // A miss comes round once more at the end of the sitting.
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
          <button type="button" className="ui h-10 shrink-0 rounded-pill bg-surface-2 px-4 text-[0.875rem] font-medium hover:bg-surface-3" onClick={() => setStopped(true)}>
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
