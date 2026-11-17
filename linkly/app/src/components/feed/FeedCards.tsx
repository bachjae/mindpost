"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronsUp, Mic, NotebookText, Sparkles, X } from "lucide-react";
import { IdeaIcon } from "@/components/learn/icons";
import type { FeedCard } from "@/lib/feed";
import { cn } from "@/lib/util";
import { Swipeable, type SwipeDir } from "./Swipeable";

export type Grade = "again" | "good" | "easy";
export interface CardProps {
  active: boolean;
  /** A link card was graded (flip) or answered (true/false), or a flashcard was graded. */
  onGrade: (card: FeedCard, grade: Grade) => void;
  /** Any other answer: right or wrong, for the counters. */
  onAnswer: (card: FeedCard, right: boolean) => void;
  /** Move on to the next card. */
  onNext: () => void;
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
    <div className="relative flex h-full flex-col">
      <div className="ui mb-3 flex items-center gap-2 px-1 text-[0.8125rem] text-text-2">
        <span className="rounded-full bg-surface px-3 py-1 font-medium text-text">{label}</span>
        <span className="line-clamp-2 min-w-0 leading-snug">{card.topic}</span>
      </div>
      {children}
      {rail && (
        // Like the buttons down the side of a video: talk it through, or open the notebook.
        <div className="absolute -right-1 bottom-24 flex flex-col gap-2 sm:-right-16 sm:bottom-1/3">
          <Link href={`/nb/${card.nbId}/ask`} aria-label="Talk about this" className="flex size-11 items-center justify-center rounded-full bg-surface shadow-sm hover:bg-surface-2">
            <Mic className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
          <Link href={`/nb/${card.nbId}`} aria-label="Open the notebook" className="flex size-11 items-center justify-center rounded-full bg-surface shadow-sm hover:bg-surface-2">
            <NotebookText className="size-5" strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

const roundBtn = "flex size-14 items-center justify-center rounded-full transition-transform active:scale-90 disabled:opacity-30";

function Verdict({ right, children }: { right: boolean; children?: React.ReactNode }) {
  return (
    <div className={cn("animate-rise mt-4 rounded-[22px] p-4", right ? "bg-ink text-on-primary" : "border border-dashed border-ink/60")} role="status">
      <div className="ui flex items-center gap-2 text-[1.0625rem] font-medium">
        <span className={cn("animate-check flex size-8 items-center justify-center rounded-full", right ? "bg-on-primary text-ink" : "border border-ink")}>
          {right ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <X className="size-4" strokeWidth={2.5} aria-hidden />}
        </span>
        {right ? "Right" : "Not quite"}
      </div>
      {children && <p className="read mt-2 text-[0.9375rem] opacity-90">{children}</p>}
    </div>
  );
}

function NextHint({ onNext }: { onNext: () => void }) {
  return (
    <button type="button" onClick={onNext} className="ui mx-auto mt-4 flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.875rem] text-text-2 hover:text-text">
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
          className="sheet flex h-full min-h-[22rem] w-full flex-col p-6 text-left"
        >
          <span className="ui flex flex-wrap items-center gap-2 text-[0.875rem] font-medium">
            <span className="flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3.5">
              <IdeaIcon item={{ label: card.a }} className="size-4" />
              {card.a}
            </span>
            <ArrowRight className="size-4 text-muted" aria-hidden />
            <span className="flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3.5">
              <IdeaIcon item={{ label: card.b }} className="size-4" />
              {card.b}
            </span>
          </span>
          <span className={cn("block font-display font-medium leading-snug transition-all", flipped ? "mt-5 text-[1.5rem]" : "my-auto py-6 text-[2rem]")}>{card.question}</span>
          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">From your notes</span>
              <span className="read mt-1.5 block text-[1.0625rem]">{card.answer}</span>
            </span>
          ) : (
            <span className="ui block text-center text-[0.9375rem] text-text-2">Think of the answer, then tap to check</span>
          )}
        </button>
      </Swipeable>
      <div className="mt-4 flex items-center justify-center gap-5">
        <button type="button" aria-label="Didn't know it" disabled={!flipped || !!done} onClick={() => fling.current?.("left")} className={cn(roundBtn, "border border-dashed border-ink bg-surface")}>
          <X className="size-6" strokeWidth={2} aria-hidden />
        </button>
        <button type="button" aria-label="Too easy" disabled={!flipped || !!done} onClick={() => grade("easy")} className={cn(roundBtn, "size-11 bg-surface")}>
          <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
        <button type="button" aria-label="Knew it" disabled={!flipped || !!done} onClick={() => fling.current?.("right")} className={cn(roundBtn, "bg-ink text-on-primary")}>
          <Check className="size-6" strokeWidth={2.25} aria-hidden />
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
          className="sheet flex h-full min-h-[22rem] w-full flex-col p-6 text-left"
          data-testid="flashcard"
        >
          <span className={cn("block font-display font-medium leading-snug transition-all", flipped ? "text-[1.5rem]" : "my-auto py-6 text-[2rem]")}>{card.front}</span>
          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">Answer</span>
              <span className="read mt-1.5 block text-[1.0625rem]">{card.back}</span>
            </span>
          ) : (
            <span className="ui block text-center text-[0.9375rem] text-text-2">Think of the answer, then tap to check</span>
          )}
        </button>
      </Swipeable>
      <div className="mt-4 flex items-center justify-center gap-5">
        <button type="button" aria-label="Didn't know it" disabled={!flipped || !!done} onClick={() => fling.current?.("left")} className={cn(roundBtn, "border border-dashed border-ink bg-surface")}>
          <X className="size-6" strokeWidth={2} aria-hidden />
        </button>
        <button type="button" aria-label="Too easy" disabled={!flipped || !!done} onClick={() => grade("easy")} className={cn(roundBtn, "size-11 bg-surface")}>
          <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
        <button type="button" aria-label="Knew it" disabled={!flipped || !!done} onClick={() => fling.current?.("right")} className={cn(roundBtn, "bg-ink text-on-primary")}>
          <Check className="size-6" strokeWidth={2.25} aria-hidden />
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
          <div className="sheet flex h-full min-h-[22rem] flex-col justify-center p-6">
            <p className="font-display text-[1.875rem] font-medium leading-snug">{card.statement}</p>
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
          <button type="button" onClick={() => fling.current?.("left")} className={cn(roundBtn, "w-28 border border-dashed border-ink bg-surface ui text-[0.9375rem] font-medium")}>
            False
          </button>
          <button type="button" onClick={() => fling.current?.("right")} className={cn(roundBtn, "w-28 bg-ink ui text-[0.9375rem] font-medium text-on-primary")}>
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
              className={cn(
                "ui flex min-h-16 items-center justify-center gap-2 rounded-[22px] px-3 py-3 text-center text-[0.9375rem] font-medium transition-colors active:scale-[0.98]",
                state === "right" ? "bg-ink text-on-primary" : state === "wrong" ? "border border-dashed border-ink line-through" : "bg-surface hover:bg-surface-2",
              )}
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
            <div className="sheet flex h-full min-h-[22rem] flex-col justify-center p-6">
              <p className="font-display text-[1.75rem] font-medium leading-snug">&ldquo;{card.statement}&rdquo;</p>
              <p className="ui mt-6 text-[0.9375rem] text-text-2">Swipe left if it&apos;s a myth, right if it&apos;s a fact.</p>
            </div>
          </Swipeable>
          <div className="mt-4 flex items-center justify-center gap-5">
            <button type="button" onClick={() => fling.current?.("left")} className={cn(roundBtn, "ui w-28 border border-dashed border-ink bg-surface text-[0.9375rem] font-medium")}>
              Myth
            </button>
            <button type="button" onClick={() => fling.current?.("right")} className={cn(roundBtn, "ui w-28 bg-ink text-[0.9375rem] font-medium text-on-primary")}>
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
      <div className="sheet-ink flex flex-1 flex-col justify-center p-7">
        <p className="read text-[1.5rem] leading-relaxed">&ldquo;{card.text}&rdquo;</p>
        <p className="ui mt-6 text-[0.875rem] opacity-60">{card.topic}</p>
      </div>
    </Frame>
  );
}

/** Every so often: how it's going, and an easy way to stop. */
export function Checkpoint({ answered, right, streak }: { answered: number; right: number; streak: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 text-center">
      <p className="ui text-[1.0625rem] text-text-2">Nice run</p>
      <p className="mt-2 font-display text-[4rem] leading-none tabular-nums">{answered}</p>
      <p className="ui mt-1 text-[1.0625rem]">cards · {answered ? Math.round((right / answered) * 100) : 0}% right</p>
      {streak > 0 && <p className="ui mt-4 rounded-full bg-ink px-4 py-2 text-[0.9375rem] font-medium text-on-primary">{streak}-day streak</p>}
      <p className="ui mt-8 flex items-center gap-1.5 text-[0.9375rem] text-text-2">
        <ChevronsUp className="size-4 animate-bounce" aria-hidden /> Keep going
      </p>
      <Link href="/home" className="ui mt-3 text-[0.9375rem] font-medium underline underline-offset-4">
        Done for now
      </Link>
    </div>
  );
}
