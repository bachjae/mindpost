"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play, X } from "lucide-react";
import { Lin } from "../Lin";
import { Button, ButtonLink, ProgressBar } from "../ui";
import { LinkTutor, type TutorResult } from "../tutor/LinkTutor";
import { MythTutor, type MythResult } from "../tutor/MythTutor";
import { ConnectCard } from "./ConnectCard";
import { Recap, type RecapData } from "./Recap";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countFading, deepQueue, litStars, rescueQueue, type QueueItem } from "@/lib/srs";
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

type Mode = "rescue" | "deep";
const GOAL = { rescue: 300, deep: 1500 } as const;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const totalLit = (nbs: Notebook[]) => nbs.reduce((n, nb) => n + litStars(nb), 0);

export function SessionRunner({ mode }: { mode: Mode }) {
  const [round, setRound] = useState(0);
  return <Session key={`${mode}-${round}`} mode={mode} onAgain={() => setRound((r) => r + 1)} />;
}

function Session({ mode, onAgain }: { mode: Mode; onAgain: () => void }) {
  const router = useRouter();
  const { notebooks, profile, getNotebook } = useLinkly();
  // Built once on mount (AppShell only renders children when the store is ready).
  const [queue] = useState<QueueItem[]>(() => (mode === "rescue" ? rescueQueue(notebooks) : deepQueue(notebooks)));
  const [litBefore] = useState(() => totalLit(notebooks));
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [forceDone, setForceDone] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [stats, setStats] = useState({ reviewed: 0, correct: 0, starsLit: 0, mythsBusted: 0, mythsSpotted: 0 });
  const [weak, setWeak] = useState<string[]>([]);

  const done = forceDone || idx >= queue.length;
  const goal = GOAL[mode];
  const timeUp = mode === "rescue" && elapsed >= goal;

  useEffect(() => {
    if (paused || done || queue.length === 0) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [paused, done, queue.length]);

  const next = useCallback(() => setIdx((i) => i + 1), []);
  const title = mode === "rescue" ? "5-min rescue" : "Deep session";

  const onLink = useCallback(
    (item: Extract<QueueItem, { kind: "link" }>) => (r: TutorResult) => {
      setStats((s) => ({ ...s, reviewed: s.reviewed + 1, correct: s.correct + (r.correct ? 1 : 0), starsLit: s.starsLit + r.starsLit }));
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
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <Lin mood={mode === "rescue" ? "happy" : "sleepy"} size={96} />
        <h1 className="font-display text-2xl">{mode === "rescue" ? "No fading stars right now! Your sky is bright." : "Nothing to study yet"}</h1>
        {mode === "rescue" ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/session?mode=deep">Deep session</ButtonLink>
            <ButtonLink href="/home" variant="secondary">
              Back home
            </ButtonLink>
          </div>
        ) : (
          <ButtonLink href="/new">Add notes to start</ButtonLink>
        )}
      </div>
    );
  }

  if (done) {
    const data: RecapData = { ...stats, seconds: elapsed, litBefore, litAfter: totalLit(notebooks), weak };
    return <Recap data={data} profile={profile} notebooks={notebooks} moreDue={mode === "rescue" && countFading(notebooks) > 0} onAgain={onAgain} />;
  }

  const item = queue[idx];
  const exit = () => (stats.reviewed > 0 ? setConfirmExit(true) : router.push("/home"));
  const timerText = mode === "rescue" ? fmt(goal - elapsed) : `${fmt(elapsed)} / ${fmt(goal)}`;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-2xl flex-col gap-3 px-4 py-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={exit} aria-label="Exit session" className="size-9 px-0">
          <X className="size-5" aria-hidden />
        </Button>
        <h1 className="font-display text-lg">{title}</h1>
        <div className="ml-auto flex items-center gap-1">
          <span className={cn("font-mono text-sm font-bold tabular-nums", timeUp && "text-amber")} role="timer" aria-label={mode === "rescue" ? "Time left" : "Time elapsed"}>
            {timerText}
          </span>
          <Button variant="ghost" size="sm" className="size-9 px-0" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume timer" : "Pause timer"}>
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </Button>
          {(timeUp || stats.reviewed > 0) && (
            <Button variant={timeUp ? "primary" : "secondary"} size="sm" onClick={() => setForceDone(true)}>
              Finish
            </Button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <ProgressBar value={idx / queue.length} label="Session progress" />
        <span className="text-sm font-bold tabular-nums text-text-2">
          {idx + 1} / {queue.length}
        </span>
      </div>
      {confirmExit && (
        <div role="alertdialog" aria-label="Leave session?" className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface-2 p-3">
          <span className="text-sm font-semibold">Leave now? Your answers so far are saved.</span>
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
        <p role="status" className="rounded-xl bg-amber-soft px-3 py-2 text-sm font-semibold text-amber">
          Time&apos;s up! Finish this one, then wrap up.
        </p>
      )}
      {paused && (
        <p role="status" className="text-center text-sm font-semibold text-text-2">
          Timer paused
        </p>
      )}
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full overflow-y-auto rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-[var(--shadow)] sm:p-5" style={{ height: "min(640px, 70dvh)" }}>
          {item.kind === "link" ? (
            <LinkTutor key={item.linkId} nbId={item.notebookId} mapId={item.mapId} linkId={item.linkId} onFinished={onLink(item)} onSkip={next} />
          ) : item.kind === "myth" ? (
            <MythTutor key={item.mythId} nbId={item.notebookId} mythId={item.mythId} onFinished={onMyth(item)} onSkip={next} />
          ) : (
            <ConnectCard key={`c-${item.mapId}`} nb={getNotebook(item.notebookId)} mapId={item.mapId} onOpen={next} onSkip={next} />
          )}
        </div>
      </div>
    </div>
  );
}
