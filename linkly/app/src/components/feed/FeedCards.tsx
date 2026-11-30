"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronsUp, Mic, NotebookText, Sparkles, X } from "lucide-react";
import { IdeaIcon } from "@/components/learn/icons";
import type { FeedCard } from "@/lib/feed";
import { hueOf } from "@/lib/util";
import { QuickQuestion } from "../practice/QuickQuestion";
import { cn } from "@/lib/util";
import { Swipeable, type SwipeDir } from "./Swipeable";

export type Grade = "again" | "good" | "easy";
export interface CardProps {
  active: boolean;
  /** A link card was graded (flip) or answered (true/false), or a flashcard was graded. */
  onGrade: (card: FeedCard, grade: Grade) => void;
  /** Any other answer: right or wrong, for the counters. */
  onAnswer: (card: FeedCard, right: boolean) => void;
  /** A question marked on the spot was answered (it records itself; this is for the counters). */
  onQuick: (card: FeedCard, right: boolean) => void;
  /** Move on to the next card. */
  onNext: () => void;
  /** Right answers in a row so far. */
  run: number;
}

/** Keys work on the active card: ← and → swipe, space flips, ↓ moves on. */
function useKeys(active: boolean, handlers: Partial<Record<"left" | "right" | "up" | "space", () => void>>) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const k = e.key === "ArrowLeft" ? "left" : e.key === "ArrowRight" ? "right" : e.key === "ArrowUp" ? "up" : e.key === " " ? "space" : null;
      if (k && ref.current[k]) {
        e.preventDefault();
        ref.current[k]!();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}

function Frame({ card, label, children, rail = true }: { card: FeedCard; label: string; children: React.ReactNode; rail?: boolean }) {
  return (
    <div className="relative flex h-full flex-col" data-hue={hueOf(card.nbId)}>
      <div className="ui mb-3 flex items-center gap-2 px-1 text-[0.8125rem] text-text-2">
        <span className="rounded-pill px-3 py-1 font-bold text-ink" style={{ background: "var(--hue)" }}>
          {label}
        </span>
        <span className="line-clamp-2 min-w-0 leading-snug">{card.topic}</span>
      </div>
      {children}
      {rail && (
        // Like the buttons down the side of a video: talk it through, or open the notebook.
        <div className="absolute -right-1 bottom-24 flex flex-col gap-2 sm:-right-16 sm:bottom-1/3">
          <Link href={`/nb/${card.nbId}/ask`} aria-label="Talk about this" className="flex size-11 items-center justify-center rounded-pill bg-surface shadow-sm hover:bg-surface-2">
            <Mic className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
          <Link href={`/nb/${card.nbId}`} aria-label="Open the notebook" className="flex size-11 items-center justify-center rounded-pill bg-surface shadow-sm hover:bg-surface-2">
            <NotebookText className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

const roundBtn = "flex h-14 w-16 items-center justify-center disabled:opacity-35 disabled:pointer-events-none";

function Verdict({ right, children }: { right: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn("animate-pop-in mt-4 rounded-2xl p-4", right ? "bg-duo-soft text-duo-text" : "bg-miss-soft text-miss-text")} role="status">
      <div className="ui flex items-center gap-2.5 text-[1.25rem] font-extrabold">
        <span className="animate-check flex size-9 items-center justify-center rounded-pill bg-surface">
          {right ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <X className="size-5" strokeWidth={3} aria-hidden />}
        </span>
        {right ? "Right" : "Not quite"}
      </div>
      {children && <p className="ui mt-2 text-[0.9375rem] font-semibold">{children}</p>}
    </div>
  );
}

function NextHint({ onNext }: { onNext: () => void }) {
  return (
    <button type="button" onClick={onNext} className="ui mx-auto mt-4 flex items-center gap-1.5 rounded-pill px-4 py-2 text-[0.875rem] text-text-2 hover:text-text">
      <ChevronsUp className="size-4 animate-bounce" aria-hidden /> Swipe up for the next one
    </button>
  );
}

/** Tinder for flashcards: tap to flip, then swipe right if you knew it, left if not. */
export function FlipCard({ card, active, onGrade, onNext }: CardProps & { card: Extract<FeedCard, { kind: "flip" }> }) {
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState<Grade | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  const grade = (g: Grade) => {
    if (done) return;
    setDone(g);
    onGrade(card, g);
    setTimeout(onNext, 450);
  };
  useKeys(active, {
    space: () => setFlipped((f) => !f),
    left: () => (flipped ? fling.current?.("left") : setFlipped(true)),
    right: () => (flipped ? fling.current?.("right") : setFlipped(true)),
    up: () => flipped && grade("easy"),
  });
  return (
    <Frame card={card} label={card.fresh ? "New" : "Review"}>
      <Swipeable enabled={flipped && !done} onSwipe={(d) => grade(d === "right" ? "good" : "again")} left="Again" right="Knew it" controlRef={fling} className="flex-1">
        <button
          type="button"
          onClick={() => setFlipped(true)}
          aria-label={flipped ? "Answer shown" : "Show the answer"}
          className="flex h-full min-h-[22rem] w-full flex-col rounded-3xl border-2 border-b-[5px] border-border bg-surface p-6 text-left"
        >
          <span className="ui flex flex-wrap items-center gap-2 text-[0.875rem] font-medium">
            <span className="flex h-9 items-center gap-1.5 rounded-pill bg-surface-2 px-3.5">
              <IdeaIcon item={{ label: card.a }} className="size-4" />
              {card.a}
            </span>
            <ArrowRight className="size-4 text-muted" aria-hidden />
            <span className="flex h-9 items-center gap-1.5 rounded-pill bg-surface-2 px-3.5">
              <IdeaIcon item={{ label: card.b }} className="size-4" />
              {card.b}
            </span>
          </span>
          <span className={cn("block font-display font-bold leading-snug transition-all", flipped ? "mt-5 text-[1.5rem]" : "my-auto py-6 text-[2rem]")}>{card.question}</span>
          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">From your notes</span>
              <span className="read mt-1.5 block text-[1.0625rem]">
                <span className="hl hl-sweep">{card.answer}</span>
              </span>
            </span>
          ) : (
            <span className="ui block text-center text-[0.9375rem] text-text-2">Think of the answer, then tap to check</span>
          )}
        </button>
      </Swipeable>
      <div className="mt-4 flex items-center justify-center gap-5">
        <button type="button" aria-label="Didn't know it" disabled={!flipped || !!done} onClick={() => fling.current?.("left")} className={cn(roundBtn, "btn-duo-red")}>
          <X className="size-7" strokeWidth={3} aria-hidden />
        </button>
        <button type="button" aria-label="Too easy" disabled={!flipped || !!done} onClick={() => grade("easy")} className={cn(roundBtn, "btn-duo-quiet")}>
          <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
        <button type="button" aria-label="Knew it" disabled={!flipped || !!done} onClick={() => fling.current?.("right")} className={cn(roundBtn, "btn-duo")}>
          <Check className="size-7" strokeWidth={3} aria-hidden />
        </button>
      </div>
    </Frame>
  );
}

/** A flashcard from an AI study set: same feel as the flip card, a plain question on the front. */
export function QACard({ card, active, onGrade, onNext }: CardProps & { card: Extract<FeedCard, { kind: "card" }> }) {
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState<Grade | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  const grade = (g: Grade) => {
    if (done) return;
    setDone(g);
    onGrade(card, g);
    setTimeout(onNext, 450);
  };
  useKeys(active, {
    space: () => setFlipped((f) => !f),
    left: () => (flipped ? fling.current?.("left") : setFlipped(true)),
    right: () => (flipped ? fling.current?.("right") : setFlipped(true)),
    up: () => flipped && grade("easy"),
  });
  return (
    <Frame card={card} label={card.fresh ? "New flashcard" : "Flashcard"}>
      <Swipeable enabled={flipped && !done} onSwipe={(d) => grade(d === "right" ? "good" : "again")} left="Again" right="Knew it" controlRef={fling} className="flex-1">
        <button
          type="button"
          onClick={() => setFlipped(true)}
          aria-label={flipped ? undefined : "Show the answer"}
          className="flex h-full min-h-[22rem] w-full flex-col rounded-3xl border-2 border-b-[5px] border-border bg-surface p-6 text-left"
          data-testid="flashcard"
        >
          <span className={cn("block font-display font-bold leading-snug transition-all", flipped ? "text-[1.5rem]" : "my-auto py-6 text-[2rem]")}>{card.front}</span>
          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">Answer</span>
              <span className="read mt-1.5 block text-[1.0625rem]">
                <span className="hl hl-sweep">{card.back}</span>
              </span>
            </span>
          ) : (
            <span className="ui block text-center text-[0.9375rem] text-text-2">Think of the answer, then tap to check</span>
          )}
        </button>
      </Swipeable>
      <div className="mt-4 flex items-center justify-center gap-5">
        <button type="button" aria-label="Didn't know it" disabled={!flipped || !!done} onClick={() => fling.current?.("left")} className={cn(roundBtn, "btn-duo-red")}>
          <X className="size-7" strokeWidth={3} aria-hidden />
        </button>
        <button type="button" aria-label="Too easy" disabled={!flipped || !!done} onClick={() => grade("easy")} className={cn(roundBtn, "btn-duo-quiet")}>
          <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
        <button type="button" aria-label="Knew it" disabled={!flipped || !!done} onClick={() => fling.current?.("right")} className={cn(roundBtn, "btn-duo")}>
          <Check className="size-7" strokeWidth={3} aria-hidden />
        </button>
      </div>
    </Frame>
  );
}

/** Swipe right if it's true, left if it's false. */
export function TrueFalseCard({ card, active, onGrade, onNext }: CardProps & { card: Extract<FeedCard, { kind: "truefalse" }> }) {
  const [answer, setAnswer] = useState<boolean | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  const right = answer !== null && answer === card.truth;
  const choose = (said: boolean) => {
    if (answer !== null) return;
    setAnswer(said);
    onGrade(card, said === card.truth ? "good" : "again");
    if (said === card.truth) setTimeout(onNext, 900);
  };
  useKeys(active, { left: () => fling.current?.("left"), right: () => fling.current?.("right") });
  return (
    <Frame card={card} label="True or false?">
      {answer === null ? (
        <Swipeable enabled onSwipe={(d) => choose(d === "right")} left="False" right="True" controlRef={fling} className="flex-1">
          <div className="flex h-full min-h-[22rem] flex-col justify-center rounded-3xl border-2 border-b-[5px] border-border bg-surface p-6">
            <p className="font-display text-[1.875rem] font-bold leading-snug">{card.statement}</p>
            <p className="ui mt-6 text-[0.9375rem] text-text-2">Swipe right if it&apos;s true, left if it&apos;s false.</p>
          </div>
        </Swipeable>
      ) : (
        <div className="flex-1">
          <div className="sheet p-6">
            <p className="font-display text-[1.5rem] font-medium leading-snug">{card.statement}</p>
            <p className="ui mt-2 text-[0.9375rem] text-text-2">You said {answer ? "true" : "false"}. It&apos;s {card.truth ? "true" : "false"}.</p>
          </div>
          <Verdict right={right}>{right ? null : card.correction}</Verdict>
          {!right && <NextHint onNext={onNext} />}
        </div>
      )}
      {answer === null && (
        <div className="mt-4 flex items-center justify-center gap-5">
          <button type="button" onClick={() => fling.current?.("left")} className="btn-duo-red ui flex h-12 w-32 items-center justify-center text-[0.875rem]">
            False
          </button>
          <button type="button" onClick={() => fling.current?.("right")} className="btn-duo ui flex h-12 w-32 items-center justify-center text-[0.875rem]">
            True
          </button>
        </div>
      )}
    </Frame>
  );
}

/** Which idea does this describe? Tap one of four. */
export function WhichCard({ card, onAnswer, onNext }: CardProps & { card: Extract<FeedCard, { kind: "which" }> }) {
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (o: string) => {
    if (picked) return;
    setPicked(o);
    onAnswer(card, o === card.answer);
    if (o === card.answer) setTimeout(onNext, 900);
  };
  return (
    <Frame card={card} label="Which idea is this?">
      <div className="sheet p-6">
        <p className="read text-[1.25rem] leading-relaxed">{card.description}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {card.options.map((o) => {
          const isAnswer = o === card.answer;
          const state = picked ? (isAnswer ? "right" : o === picked ? "wrong" : "idle") : "idle";
          return (
            <button
              key={o}
              type="button"
              onClick={() => pick(o)}
              data-state={state === "idle" ? undefined : state}
              className={cn("tile-duo ui flex min-h-16 items-center justify-center gap-2 px-3 py-3 text-center text-[0.9375rem] font-semibold", state === "wrong" && "animate-shake")}
            >
              <IdeaIcon item={{ label: o }} className="size-5" />
              {o}
            </button>
          );
        })}
      </div>
      {picked && picked !== card.answer && <NextHint onNext={onNext} />}
    </Frame>
  );
}

/** Myth or fact? Swipe left for myth. (It's always something the student once got wrong.) */
export function MythCard({ card, active, onAnswer, onNext }: CardProps & { card: Extract<FeedCard, { kind: "myth" }> }) {
  const [said, setSaid] = useState<"myth" | "fact" | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  useKeys(active, { left: () => fling.current?.("left"), right: () => fling.current?.("right") });
  const choose = (d: SwipeDir) => {
    const s = d === "left" ? "myth" : "fact";
    setSaid(s);
    onAnswer(card, s === "myth");
  };
  return (
    <Frame card={card} label="Myth or fact?">
      {said === null ? (
        <>
          <Swipeable enabled onSwipe={choose} left="Myth" right="Fact" controlRef={fling} className="flex-1">
            <div className="flex h-full min-h-[22rem] flex-col justify-center rounded-3xl border-2 border-b-[5px] border-border bg-surface p-6">
              <p className="font-display text-[1.75rem] font-bold leading-snug">&ldquo;{card.statement}&rdquo;</p>
              <p className="ui mt-6 text-[0.9375rem] text-text-2">Swipe left if it&apos;s a myth, right if it&apos;s a fact.</p>
            </div>
          </Swipeable>
          <div className="mt-4 flex items-center justify-center gap-5">
            <button type="button" onClick={() => fling.current?.("left")} className="btn-duo-red ui flex h-12 w-32 items-center justify-center text-[0.875rem]">
              Myth
            </button>
            <button type="button" onClick={() => fling.current?.("right")} className="btn-duo ui flex h-12 w-32 items-center justify-center text-[0.875rem]">
              Fact
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1">
          <div className="sheet p-6">
            <p className="font-display text-[1.375rem] font-medium leading-snug line-through decoration-1">&ldquo;{card.statement}&rdquo;</p>
          </div>
          <Verdict right={said === "myth"}>{card.correction}</Verdict>
          <NextHint onNext={onNext} />
        </div>
      )}
    </Frame>
  );
}

/** A line from the notes, to read: the breather between questions. */
export function FactCard({ card }: CardProps & { card: Extract<FeedCard, { kind: "fact" }> }) {
  return (
    <Frame card={card} label="From your notes">
      <div className="flex flex-1 flex-col justify-center rounded-card p-7 text-ink" style={{ background: "var(--hue)" }}>
        <p className="read text-[1.5rem] leading-relaxed">&ldquo;{card.text}&rdquo;</p>
        <p className="ui mt-6 text-[0.875rem] opacity-70">{card.topic}</p>
      </div>
    </Frame>
  );
}

/** A question marked on the spot: choose the answer, or type it. */
export function QuickCard({ card, active, onQuick, onNext, run }: CardProps & { card: Extract<FeedCard, { kind: "quick" }> }) {
  return (
    <Frame card={card} label={card.q.kind === "choice" ? (card.q.fresh ? "New question" : "Quiz") : "Type it"} rail={false}>
      <div className="flex min-h-[22rem] flex-1 flex-col justify-center overflow-y-auto rounded-3xl border-2 border-b-[5px] border-border bg-surface p-5 sm:p-6" data-noswipe>
        <QuickQuestion q={card.q} big autoFocus={active} run={run} onAnswered={(right) => onQuick(card, right)} onNext={onNext} />
      </div>
    </Frame>
  );
}

const CONFETTI = ["#58cc02", "#1cb0f6", "#ffc800", "#ff9600", "#ce82ff", "#ff4b4b"];

/** A handful of paper thrown up from one point. */
export function Confetti({ n = 26 }: { n?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/3">
      {Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.3;
        const dist = 90 + ((i * 53) % 110);
        return (
          <span
            key={i}
            className="confetti-bit"
            style={{ background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 5) * 30}ms`, ["--dx" as string]: `${Math.cos(angle) * dist}px`, ["--dy" as string]: `${Math.sin(angle) * dist - 40}px`, ["--rot" as string]: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg` }}
          />
        );
      })}
    </span>
  );
}

/** Every so often: how it's going, and an easy way to stop. */
export function Checkpoint({ answered, right, streak, xp, active }: { answered: number; right: number; streak: number; xp: number; active: boolean }) {
  const pct = answered ? Math.round((right / answered) * 100) : 0;
  return (
    <div className="relative flex h-full flex-col items-center justify-center px-4 text-center">
      {active && pct >= 70 && <Confetti />}
      <p className="ui text-[1.0625rem] text-text-2">{pct >= 90 ? "On fire" : pct >= 70 ? "Nice run" : "Keep at it"}</p>
      <p className="mt-2 font-display text-[4rem] font-extrabold leading-none tabular-nums text-[#ffb100]">+{xp}</p>
      <p className="ui mt-2 text-[1.0625rem]">
        XP this sitting · {answered} answered · {pct}% right
      </p>
      {streak > 0 && <p className="ui mt-4 rounded-pill bg-[#fff0d9] px-4 py-2 text-[0.9375rem] font-extrabold text-[#ff9600]">{streak}-day streak</p>}
      <p className="ui mt-8 flex items-center gap-1.5 text-[0.9375rem] text-text-2">
        <ChevronsUp className="size-4 animate-bounce" aria-hidden /> Keep going
      </p>
      <Link href="/home" className="ui mt-3 text-[0.9375rem] font-medium underline underline-offset-4">
        Done for now
      </Link>
    </div>
  );
}
