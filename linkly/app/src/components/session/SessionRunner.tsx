"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, X } from "lucide-react";
import { Lin, LinKy } from "../Lin";
import { Button, ButtonLink, ProgressBar } from "../ui";
import { LinkTutor, type TutorResult } from "../tutor/LinkTutor";
import { MythTutor, type MythResult } from "../tutor/MythTutor";
import { Recap, type RecapData } from "./Recap";
import { planRoute, routeSeed, seededRandom, type Route } from "@/lib/route";
import { useLinkly } from "@/lib/store/StoreProvider";
import { litStars, mapQuiz, practiceTest, studyPlan, type QueueItem } from "@/lib/srs";
import { DEFAULT_DAILY_NEW, type Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export type SessionKind =
  | { kind: "study"; minutes: 5 | 15 | 25; more?: boolean }
  | { kind: "test"; notebookId: string }
  | { kind: "map"; notebookId: string; mapId: string };

const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const totalLit = (nbs: Notebook[]) => nbs.reduce((n, nb) => n + litStars(nb), 0);

export function SessionRunner({ session }: { session: SessionKind }) {
  const [round, setRound] = useState(0);
  const key = session.kind === "study" ? `s-${session.minutes}-${session.more}` : session.kind === "map" ? `m-${session.mapId}` : `t-${session.notebookId}`;
  return <Session key={`${key}-${round}`} session={session} round={round} onAgain={() => setRound((r) => r + 1)} />;
}

function buildQueue(session: SessionKind, notebooks: Notebook[], dailyNew: number | undefined): QueueItem[] {
  if (session.kind === "test" || session.kind === "map") {
    const nb = notebooks.find((n) => n.id === session.notebookId);
    if (!nb) return [];
    return session.kind === "test" ? practiceTest(nb) : mapQuiz(nb, session.mapId);
  }
  // "Learn more anyway" lifts today's new-link cap by 5 for this session.
  const cap = (dailyNew ?? DEFAULT_DAILY_NEW) + (session.more ? 5 : 0);
  return studyPlan(notebooks, { dailyNew: cap }, session.minutes).queue;
}

/** Study and map sessions follow the links from idea to idea, so each question builds on the last; a practice test keeps its weakest-first order. */
export function sessionRoute(session: SessionKind, notebooks: Notebook[], dailyNew: number | undefined, round = 0): Route | null {
  const items = buildQueue(session, notebooks, dailyNew);
  if (session.kind === "test") return null;
  const minutes = session.kind === "study" ? session.minutes : 0;
  return planRoute(items, notebooks, seededRandom(`${routeSeed(minutes, round)}:${session.kind}`));
}

function Session({ session, round, onAgain }: { session: SessionKind; round: number; onAgain: () => void }) {
  const router = useRouter();
  const { notebooks, profile, getNotebook } = useLinkly();
  const test = session.kind === "test";
  const timed = session.kind === "study";
  // Built once on mount (AppShell only renders children when the store is ready).
  const [route] = useState<Route | null>(() => sessionRoute(session, notebooks, profile.dailyNew, round));
  const [queue] = useState<QueueItem[]>(() => route?.queue ?? buildQueue(session, notebooks, profile.dailyNew));
  const [litBefore] = useState(() => totalLit(notebooks));
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [forceDone, setForceDone] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [stats, setStats] = useState({ reviewed: 0, correct: 0, starsLit: 0, mythsBusted: 0, mythsSpotted: 0, learned: 0, removed: 0 });
  const [weak, setWeak] = useState<string[]>([]);

  const done = forceDone || idx >= queue.length;
  const goal = session.kind === "study" ? session.minutes * 60 : 0;
  const timeUp = timed && elapsed >= goal;

  useEffect(() => {
    if (paused || done || queue.length === 0) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [paused, done, queue.length]);

  // When time is up, wrap up after the item in progress instead of starting another.
  const next = useCallback(() => {
    if (timeUp) setForceDone(true);
    else setIdx((i) => i + 1);
  }, [timeUp]);

  const title =
    session.kind === "test"
      ? `Practice test: ${getNotebook(session.notebookId)?.title ?? ""}`
      : session.kind === "map"
        ? `Quiz: ${getNotebook(session.notebookId)?.maps.find((m) => m.id === session.mapId)?.title ?? ""}`
        : `${session.minutes}-minute study`;

  const onLink = useCallback(
    (item: Extract<QueueItem, { kind: "link" }>) => (r: TutorResult) => {
      setStats((s) => ({
        ...s,
        reviewed: s.reviewed + 1,
        correct: s.correct + (r.correct ? 1 : 0),
        starsLit: s.starsLit + r.starsLit,
        learned: s.learned + (item.fresh && !r.removed ? 1 : 0),
        removed: s.removed + (r.removed ? 1 : 0),
      }));
      if (!r.correct) {
        const map = getNotebook(item.notebookId)?.maps.find((m) => m.id === item.mapId);
        const link = map?.links.find((l) => l.id === item.linkId);
        const a = map?.concepts.find((c) => c.id === link?.source)?.label;
        const b = map?.concepts.find((c) => c.id === link?.target)?.label;
        if (a && b) setWeak((w) => [...w, `${a} ↔ ${b}`]);
      }
      next();
    },
    [getNotebook, next],
  );
  const onMyth = useCallback(
    (item: Extract<QueueItem, { kind: "myth" }>) => (r: MythResult) => {
      setStats((s) => ({
        ...s,
        reviewed: s.reviewed + 1,
        correct: s.correct + (r.correct ? 1 : 0),
        mythsBusted: s.mythsBusted + (r.busted ? 1 : 0),
        mythsSpotted: s.mythsSpotted + 1,
      }));
      if (!r.correct) {
        const t = getNotebook(item.notebookId)?.myths.find((m) => m.id === item.mythId)?.title;
        if (t) setWeak((w) => [...w, t]);
      }
      next();
    },
    [getNotebook, next],
  );

  if (queue.length === 0) {
    return <EmptySession session={session} notebooks={notebooks} dailyNew={profile.dailyNew} />;
  }

  if (done) {
    const data: RecapData = { ...stats, seconds: elapsed, litBefore, litAfter: totalLit(notebooks), weak, test };
    const more = buildQueue(session.kind === "study" ? { ...session, more: false } : session, notebooks, profile.dailyNew).length > 0;
    const nextMap = session.kind === "map" ? nextMapToLearn(notebooks, session.notebookId, session.mapId) : null;
    return <Recap data={data} profile={profile} moreToDo={!test && more} onAgain={onAgain} nextLesson={nextMap} />;
  }

  const item = queue[idx];
  const exit = () => (stats.reviewed > 0 ? setConfirmExit(true) : router.push("/home"));

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-4xl flex-col gap-3 px-4 py-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={exit} aria-label="Exit session">
          <X className="size-5" aria-hidden />
        </Button>
        <h1 className="min-w-0 truncate font-display text-lg">{title}</h1>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {timed && (
            <>
              <span className={cn("rounded-full bg-surface-2 px-3 py-1 text-[0.9375rem] font-black tabular-nums", timeUp && "bg-amber-soft text-amber")} role="timer" aria-label="Time left">
                {fmt(goal - elapsed)}
              </span>
              <Button variant="ghost" size="icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume timer" : "Pause timer"}>
                {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
              </Button>
            </>
          )}
          {(timeUp || stats.reviewed > 0) && (
            <Button variant={timeUp ? "primary" : "secondary"} size="sm" onClick={() => setForceDone(true)}>
              Finish
            </Button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <ProgressBar value={idx / queue.length} label="Session progress" />
        <span className="shrink-0 text-sm font-black tabular-nums text-text-2" aria-label="Question number">
          {idx + 1} of {queue.length}
        </span>
      </div>
      {confirmExit && (
        <div role="alertdialog" aria-label="Leave session?" className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-border bg-surface-2 p-3">
          <span className="text-sm font-bold">Leave now? Your answers so far are saved.</span>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setConfirmExit(false)} autoFocus>
            Keep going
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setForceDone(true)}>
            Finish &amp; see recap
          </Button>
          <Button size="sm" variant="danger" onClick={() => router.push("/home")}>
            Exit
          </Button>
        </div>
      )}
      {timeUp && (
        <p role="status" className="rounded-2xl bg-amber-soft px-3 py-2 text-sm font-bold text-amber">
          Time&apos;s up! Finish this one, then we&apos;ll wrap up.
        </p>
      )}
      {paused && (
        <p role="status" className="text-center text-sm font-semibold text-text-2">
          Timer paused
        </p>
      )}
      <div className="flex flex-1 items-start justify-center">
        <div className="w-full overflow-y-auto rounded-3xl border-2 border-border bg-surface shadow-[0_4px_0_var(--border)]" style={{ height: "min(660px, 72dvh)" }}>
          {item.kind === "link" ? (
            <LinkTutor key={item.linkId} nbId={item.notebookId} mapId={item.mapId} linkId={item.linkId} test={test} onFinished={onLink(item)} onSkip={next} />
          ) : (
            <MythTutor key={item.mythId} nbId={item.notebookId} mythId={item.mythId} onFinished={onMyth(item)} onSkip={next} />
          )}
        </div>
      </div>
    </div>
  );
}

/** The next map in the notebook that still has links to learn, for "Learn the next map". */
function nextMapToLearn(notebooks: Notebook[], nbId: string, mapId: string): { href: string; title: string } | null {
  const nb = notebooks.find((n) => n.id === nbId);
  if (!nb) return null;
  const at = nb.maps.findIndex((m) => m.id === mapId);
  const next = [...nb.maps.slice(at + 1), ...nb.maps.slice(0, Math.max(0, at))].find((m) => m.links.some((l) => l.status === "ghost" || !l.card));
  return next ? { href: `/nb/${nb.id}/learn/${next.id}`, title: next.title } : null;
}

function EmptySession({ session, notebooks, dailyNew }: { session: SessionKind; notebooks: Notebook[]; dailyNew?: number }) {
  if (session.kind !== "study") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <Lin mood="thinking" size={110} />
        <h1 className="font-display text-2xl">{session.kind === "test" ? "Nothing to test yet" : "Nothing to quiz here right now"}</h1>
        <p className="text-text-2">
          {session.kind === "test" ? "This notebook has no links yet. Add notes or draw a link first." : "Every link in this topic is learned and nothing needs a review. Nice!"}
        </p>
        <ButtonLink href={`/nb/${session.notebookId}`}>Back to notebook</ButtonLink>
      </div>
    );
  }
  const plan = studyPlan(notebooks, { dailyNew }, session.minutes);
  const capped = plan.fresh > 0 && plan.freshAllowed === 0;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <LinKy mood={notebooks.length ? "celebrate" : "sleepy"} size={110} />
      {notebooks.length === 0 ? (
        <>
          <h1 className="font-display text-2xl">Nothing to study yet</h1>
          <ButtonLink href="/new">Add notes to start</ButtonLink>
        </>
      ) : capped ? (
        <>
          <h1 className="font-display text-2xl">You&apos;ve learned {dailyNew ?? DEFAULT_DAILY_NEW} new ideas today!</h1>
          <p className="text-text-2">Nothing needs a review right now. Stopping here keeps tomorrow&apos;s reviews small, but you can keep going.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href={`/session?min=${session.minutes}&more=1`}>Learn 5 more</ButtonLink>
            <ButtonLink href="/home" variant="secondary">
              Back home
            </ButtonLink>
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display text-2xl">All caught up!</h1>
          <p className="text-text-2">Nothing needs a review and there&apos;s nothing new to learn. Add more notes to keep growing.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/new">Add notes</ButtonLink>
            <ButtonLink href="/home" variant="secondary">
              Back home
            </ButtonLink>
          </div>
        </>
      )}
    </div>
  );
}
