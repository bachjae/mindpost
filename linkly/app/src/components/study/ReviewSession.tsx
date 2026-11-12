"use client";
// Review: one recall question at a time, due items first, misses come round once more before the end.
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { mapQuiz, nextDue, reviewCounts, reviewQueue, type QueueItem } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { Button, ButtonLink, Label, ProgressBar } from "../ui";
import { MisconceptionCard, RecallCard, dueText, type TutorResult } from "./RecallCard";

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
      <div className="prose-page mx-auto space-y-5 py-10">
        <Label>Review · {title}</Label>
        <h1 className="text-3xl">{scope.length === 0 || scope.every((n) => n.maps.every((m) => m.links.length === 0)) ? "Nothing to review yet." : "Nothing is due."}</h1>
        <p className="text-text-2">
          {scope.length === 0
            ? "Add some notes first."
            : capped
              ? `You've met today's limit for new material, which keeps tomorrow's reviews short. ${next ? `The next review comes due ${dueText(next.toISOString())}.` : ""}`
              : next
                ? `Everything you've learned is still fresh. The next review comes due ${dueText(next.toISOString())}.`
                : "Add notes, or connect ideas in a notebook, and they'll show up here."}
        </p>
        <div className="flex flex-wrap gap-3">
          {capped && <ButtonLink href={`/session?${nbId ? `nb=${nbId}&` : ""}more=1`}>Learn 5 more anyway</ButtonLink>}
          {scope.length === 0 ? <ButtonLink href="/new">Add notes</ButtonLink> : <ButtonLink href={back} variant={capped ? "secondary" : "primary"}>Other ways to study</ButtonLink>}
        </div>
      </div>
    );
  }

  if (stopped || idx >= queue.length) {
    const next = nextDue(scope);
    const left = reviewQueue(scope, profile).length;
    return (
      <div className="prose-page mx-auto space-y-6 py-10">
        <Label>Review finished · {title}</Label>
        <h1 className="text-3xl">
          {stats.correct} of {stats.done} right.
        </h1>
        <p className="text-text-2">
          {missed.length ? "The ones you missed are scheduled to come back soon; the rest move further out." : stats.done ? "Each of these now waits longer before it comes back." : "No answers recorded this time."}{" "}
          {next && !left ? `Next review ${dueText(next.toISOString())}.` : ""}
        </p>
        {missed.length > 0 && (
          <section>
            <Label>Look at again</Label>
            <ul className="mt-2 divide-y divide-border border-y border-border">
              {[...new Set(missed)].map((m) => (
                <li key={m} className="py-2">
                  {m}
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap gap-3">
          {left > 0 && !mapId && <Button onClick={onAgain}>Keep going ({left} more)</Button>}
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
    <div className="prose-page mx-auto flex min-h-[70dvh] flex-col gap-6">
      <div className="space-y-2">
        <div className="ui flex items-baseline justify-between text-[0.8125rem] text-text-2">
          <span>Review · {title}</span>
          <span className="flex items-baseline gap-4">
            <span className="tabular-nums" aria-label="Progress">
              {idx + 1} / {queue.length}
            </span>
            {stats.done > 0 && (
              <button type="button" className="link hover:text-text" onClick={() => setStopped(true)}>
                Finish
              </button>
            )}
          </span>
        </div>
        <ProgressBar value={idx / queue.length} label="Review progress" />
      </div>
      {item.kind === "link" ? (
        <RecallCard key={`${item.linkId}-${idx}`} nbId={item.notebookId} mapId={item.mapId} linkId={item.linkId} onFinished={done} onSkip={() => setIdx((i) => i + 1)} />
      ) : (
        <MisconceptionCard key={`${item.mythId}-${idx}`} nbId={item.notebookId} mythId={item.mythId} onFinished={done} onSkip={() => setIdx((i) => i + 1)} />
      )}
    </div>
  );
}
