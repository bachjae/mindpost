"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronsUp, RotateCw, X } from "lucide-react";
import { Flame, Mic, NotebookText, Sparkles } from "@/components/Icon3D";
import { IdeaIcon } from "@/components/learn/icons";
import type { FeedCard } from "@/lib/feed";
import { cn, hueOf } from "@/lib/util";
import { QuickQuestion } from "../practice/QuickQuestion";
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
      <div className="ui mb-3 flex items-center gap-2.5 px-0.5 text-[0.8125rem] text-text-2">
        <span className="mono inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-text">
          <span className="size-1.5 rounded-pill" style={{ background: "var(--hue-accent, var(--accent))" }} aria-hidden="true" />
          {label}
        </span>
        <span className="line-clamp-1 min-w-0 flex-1 font-medium text-text-2">{card.topic}</span>
      </div>
      {children}
      {rail && (
        <div className="absolute -right-1 bottom-24 flex flex-col gap-2 sm:-right-14 sm:bottom-1/3">
          <Link
            href={`/nb/${card.nbId}/ask`}
            aria-label="Talk about this"
            className="glass flex size-10 items-center justify-center rounded-xl text-text-2 shadow-sm transition-colors hover:border-border-strong hover:text-text"
          >
            <Mic className="size-4" strokeWidth={1.85} aria-hidden="true" />
          </Link>
          <Link
            href={`/nb/${card.nbId}`}
            aria-label="Open the notebook"
            className="glass flex size-10 items-center justify-center rounded-xl text-text-2 shadow-sm transition-colors hover:border-border-strong hover:text-text"
          >
            <NotebookText className="size-4" strokeWidth={1.85} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}

function GradeDock({
  flipped,
  done,
  onAgain,
  onEasy,
  onGood,
}: {
  flipped: boolean;
  done: boolean;
  onAgain: () => void;
  onEasy: () => void;
  onGood: () => void;
}) {
  const disabled = !flipped || done;
  return (
    <div className="mt-3.5 grid grid-cols-3 gap-2.5">
      <button
        type="button"
        aria-label="Didn't know it"
        disabled={disabled}
        onClick={onAgain}
        className="ui flex h-13 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#f43f5e]/30 bg-[#f43f5e]/10 px-3 text-miss-text transition-all hover:bg-[#f43f5e]/18 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35"
      >
        <span aria-hidden="true" className="flex items-center gap-1.5 text-[0.8125rem] font-semibold">
          <X className="size-3.5" strokeWidth={2.5} />
          Again
          <kbd className="kbd hidden border-[#f43f5e]/30 bg-transparent text-miss-text sm:inline-block">←</kbd>
        </span>
        <span aria-hidden="true" className="mono text-[0.6875rem] opacity-80">
          &lt;10m
        </span>
      </button>

      <button
        type="button"
        aria-label="Too easy"
        disabled={disabled}
        onClick={onEasy}
        className="btn-soft ui flex h-13 flex-col items-center justify-center gap-0.5 rounded-xl px-3 text-text-2 transition-all hover:text-text active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35"
      >
        <span aria-hidden="true" className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-text">
          <Sparkles className="size-3.5 text-accent" strokeWidth={2} />
          Easy
          <kbd className="kbd hidden sm:inline-block">↑</kbd>
        </span>
        <span aria-hidden="true" className="mono text-[0.6875rem] text-muted">
          4d+
        </span>
      </button>

      <button
        type="button"
        aria-label="Knew it"
        disabled={disabled}
        onClick={onGood}
        className="ui flex h-13 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#10b981]/35 bg-[#10b981]/12 px-3 text-duo-text transition-all hover:bg-[#10b981]/20 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35"
      >
        <span aria-hidden="true" className="flex items-center gap-1.5 text-[0.8125rem] font-semibold">
          <Check className="size-3.5" strokeWidth={2.75} />
          Knew it
          <kbd className="kbd hidden border-[#10b981]/30 bg-transparent text-duo-text sm:inline-block">→</kbd>
        </span>
        <span aria-hidden="true" className="mono text-[0.6875rem] opacity-80">
          1d+
        </span>
      </button>
    </div>
  );
}

function Verdict({ right, children }: { right: boolean; children?: React.ReactNode }) {
  return (
    <div
      className={cn(
        "animate-pop-in mt-3.5 rounded-2xl border p-4",
        right ? "border-[#10b981]/35 bg-[#10b981]/10" : "border-[#f43f5e]/35 bg-[#f43f5e]/10",
      )}
      role="status"
    >
      <div className={cn("ui flex items-center gap-2.5 text-[1.0625rem] font-semibold", right ? "text-duo-text" : "text-miss-text")}>
        <span
          aria-hidden="true"
          className={cn("animate-check flex size-7 items-center justify-center rounded-lg text-white", right ? "bg-[#10b981]" : "bg-[#f43f5e]")}
        >
          {right ? <Check className="size-4" strokeWidth={2.75} /> : <X className="size-4" strokeWidth={2.75} />}
        </span>
        {right ? "Right" : "Not quite"}
      </div>
      {children && <p className="ui mt-2 text-[0.875rem] leading-relaxed text-text">{children}</p>}
    </div>
  );
}

function NextHint({ onNext }: { onNext: () => void }) {
  return (
    <button
      type="button"
      onClick={onNext}
      className="ui mx-auto mt-3.5 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-[0.8125rem] font-medium text-text-2 transition-colors hover:border-border-strong hover:text-text"
    >
      <ChevronsUp className="size-3.5 animate-bounce text-accent" aria-hidden="true" />
      Next card
      <kbd aria-hidden="true" className="kbd hidden sm:inline-block">
        ↓
      </kbd>
    </button>
  );
}

/** Tactile concept-link flip card: tap or press Space to reveal, then swipe or use arrow keys to grade. */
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
    <Frame card={card} label={card.fresh ? "New link" : "Review"}>
      <Swipeable enabled={flipped && !done} onSwipe={(d) => grade(d === "right" ? "good" : "again")} left="Again" right="Knew it" controlRef={fling} className="flex-1">
        <button
          type="button"
          onClick={() => setFlipped(true)}
          aria-label={flipped ? "Answer shown" : "Show the answer"}
          className="card-hue flex h-full min-h-[21rem] w-full flex-col justify-between p-6 text-left shadow-[var(--shadow-lift)]"
        >
          <span className="ui flex flex-wrap items-center gap-2 text-[0.8125rem] font-medium">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-2/80 px-3 text-text">
              <IdeaIcon item={{ label: card.a }} className="size-3.5 text-accent" />
              {card.a}
            </span>
            <ArrowRight className="size-3.5 text-muted" aria-hidden="true" />
            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-2/80 px-3 text-text">
              <IdeaIcon item={{ label: card.b }} className="size-3.5 text-accent" />
              {card.b}
            </span>
          </span>

          <span className={cn("block font-display font-semibold leading-snug tracking-tight transition-all", flipped ? "mt-5 text-[1.375rem]" : "my-auto py-6 text-[1.75rem]")}>
            {card.question}
          </span>

          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">From your notes</span>
              <span className="read mt-1.5 block text-[1.03125rem] leading-relaxed text-text">
                <span className="hl hl-sweep">{card.answer}</span>
              </span>
            </span>
          ) : (
            <span aria-hidden="true" className="ui flex items-center justify-between border-t border-border/60 pt-3.5 text-[0.8125rem] text-text-2">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="size-3.5 text-muted" />
                Tap to reveal answer
              </span>
              <kbd className="kbd hidden sm:inline-block">Space</kbd>
            </span>
          )}
        </button>
      </Swipeable>
      <GradeDock
        flipped={flipped}
        done={!!done}
        onAgain={() => fling.current?.("left")}
        onEasy={() => grade("easy")}
        onGood={() => fling.current?.("right")}
      />
    </Frame>
  );
}

/** Tactile study-set flashcard: tap or Space to flip, grade with FSRS intervals. */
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
          className="card-hue flex h-full min-h-[21rem] w-full flex-col justify-between p-6 text-left shadow-[var(--shadow-lift)]"
          data-testid="flashcard"
        >
          <span className={cn("block font-display font-semibold leading-snug tracking-tight transition-all", flipped ? "text-[1.375rem]" : "my-auto py-6 text-[1.75rem]")}>
            {card.front}
          </span>
          {flipped ? (
            <span className="animate-rise mt-5 block border-t border-border pt-5">
              <span className="label">Answer</span>
              <span className="read mt-1.5 block text-[1.03125rem] leading-relaxed text-text">
                <span className="hl hl-sweep">{card.back}</span>
              </span>
            </span>
          ) : (
            <span aria-hidden="true" className="ui flex items-center justify-between border-t border-border/60 pt-3.5 text-[0.8125rem] text-text-2">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="size-3.5 text-muted" />
                Tap to reveal answer
              </span>
              <kbd className="kbd hidden sm:inline-block">Space</kbd>
            </span>
          )}
        </button>
      </Swipeable>
      <GradeDock
        flipped={flipped}
        done={!!done}
        onAgain={() => fling.current?.("left")}
        onEasy={() => grade("easy")}
        onGood={() => fling.current?.("right")}
      />
    </Frame>
  );
}

/** Swipe right if true, left if false. */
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
          <div className="card-hue flex h-full min-h-[21rem] flex-col justify-between p-6 shadow-[var(--shadow-lift)]">
            <div className="my-auto py-4">
              <p className="font-display text-[1.625rem] font-semibold leading-snug tracking-tight">{card.statement}</p>
            </div>
            <p className="ui border-t border-border/60 pt-3.5 text-[0.8125rem] text-text-2">
              Swipe right for <strong className="font-semibold text-text">True</strong>, left for <strong className="font-semibold text-text">False</strong>.
            </p>
          </div>
        </Swipeable>
      ) : (
        <div className="flex-1">
          <div className="sheet p-6">
            <p className="font-display text-[1.375rem] font-medium leading-snug">{card.statement}</p>
            <p className="ui mt-2 text-[0.875rem] text-text-2">
              You said {answer ? "true" : "false"} · Statement is <strong className="font-semibold text-text">{card.truth ? "true" : "false"}</strong>.
            </p>
          </div>
          <Verdict right={right}>{right ? null : card.correction}</Verdict>
          {!right && <NextHint onNext={onNext} />}
        </div>
      )}
      {answer === null && (
        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fling.current?.("left")}
            className="ui flex h-12 items-center justify-center gap-2 rounded-xl border border-[#f43f5e]/30 bg-[#f43f5e]/10 text-[0.875rem] font-semibold text-miss-text transition-all hover:bg-[#f43f5e]/18 active:scale-[0.98]"
          >
            False
            <kbd aria-hidden="true" className="kbd hidden border-[#f43f5e]/30 bg-transparent text-miss-text sm:inline-block">
              ←
            </kbd>
          </button>
          <button
            type="button"
            onClick={() => fling.current?.("right")}
            className="ui flex h-12 items-center justify-center gap-2 rounded-xl border border-[#10b981]/35 bg-[#10b981]/12 text-[0.875rem] font-semibold text-duo-text transition-all hover:bg-[#10b981]/20 active:scale-[0.98]"
          >
            True
            <kbd aria-hidden="true" className="kbd hidden border-[#10b981]/30 bg-transparent text-duo-text sm:inline-block">
              →
            </kbd>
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
      <div className="card-hue p-6">
        <p className="read text-[1.1875rem] leading-relaxed text-text">{card.description}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {card.options.map((o) => {
          const isAnswer = o === card.answer;
          const state = picked ? (isAnswer ? "right" : o === picked ? "wrong" : "idle") : "idle";
          return (
            <button
              key={o}
              type="button"
              onClick={() => pick(o)}
              data-state={state === "idle" ? undefined : state}
              className={cn(
                "tile-duo ui flex min-h-14 items-center justify-center gap-2 px-3.5 py-3 text-center text-[0.875rem] font-medium",
                state === "wrong" && "animate-shake",
                picked && state === "idle" && "opacity-45",
              )}
            >
              <IdeaIcon item={{ label: o }} className="size-4 shrink-0 text-accent" />
              <span>{o}</span>
            </button>
          );
        })}
      </div>
      {picked && picked !== card.answer && <NextHint onNext={onNext} />}
    </Frame>
  );
}

/** Myth or fact? Swipe left for myth. */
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
            <div className="card-hue flex h-full min-h-[21rem] flex-col justify-between p-6 shadow-[var(--shadow-lift)]">
              <div className="my-auto py-4">
                <p className="font-display text-[1.625rem] font-semibold leading-snug tracking-tight">&ldquo;{card.statement}&rdquo;</p>
              </div>
              <p className="ui border-t border-border/60 pt-3.5 text-[0.8125rem] text-text-2">
                Swipe left if it&apos;s a <strong className="font-semibold text-text">Myth</strong>, right if it&apos;s a <strong className="font-semibold text-text">Fact</strong>.
              </p>
            </div>
          </Swipeable>
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => fling.current?.("left")}
              className="ui flex h-12 items-center justify-center gap-2 rounded-xl border border-[#f43f5e]/30 bg-[#f43f5e]/10 text-[0.875rem] font-semibold text-miss-text transition-all hover:bg-[#f43f5e]/18 active:scale-[0.98]"
            >
              Myth
              <kbd aria-hidden="true" className="kbd hidden border-[#f43f5e]/30 bg-transparent text-miss-text sm:inline-block">
                ←
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => fling.current?.("right")}
              className="ui flex h-12 items-center justify-center gap-2 rounded-xl border border-[#10b981]/35 bg-[#10b981]/12 text-[0.875rem] font-semibold text-duo-text transition-all hover:bg-[#10b981]/20 active:scale-[0.98]"
            >
              Fact
              <kbd aria-hidden="true" className="kbd hidden border-[#10b981]/30 bg-transparent text-duo-text sm:inline-block">
                →
              </kbd>
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1">
          <div className="sheet p-6">
            <p className="font-display text-[1.3125rem] font-medium leading-snug text-muted line-through decoration-[#f43f5e]/60">&ldquo;{card.statement}&rdquo;</p>
          </div>
          <Verdict right={said === "myth"}>{card.correction}</Verdict>
          <NextHint onNext={onNext} />
        </div>
      )}
    </Frame>
  );
}

/** Key excerpt from the notes: a calm reading breather between recall cards. */
export function FactCard({ card }: CardProps & { card: Extract<FeedCard, { kind: "fact" }> }) {
  return (
    <Frame card={card} label="Key Excerpt">
      <div className="card-hue flex flex-1 flex-col justify-center p-7 shadow-[var(--shadow-lift)]">
        <p className="read border-l-2 border-accent pl-4 text-[1.375rem] leading-relaxed text-text">&ldquo;{card.text}&rdquo;</p>
        <p className="mono mt-6 text-[0.75rem] uppercase tracking-wider text-text-2">{card.topic}</p>
      </div>
    </Frame>
  );
}

/** Instant-graded quiz or term-type card inside the feed. */
export function QuickCard({ card, active, onQuick, onNext, run }: CardProps & { card: Extract<FeedCard, { kind: "quick" }> }) {
  return (
    <Frame card={card} label={card.q.kind === "choice" ? (card.q.fresh ? "New question" : "Quiz") : "Type term"} rail={false}>
      <div className="card-hue flex min-h-[21rem] flex-1 flex-col justify-center overflow-y-auto p-5 shadow-[var(--shadow-lift)] sm:p-6" data-noswipe>
        <QuickQuestion q={card.q} big autoFocus={active} run={run} onAnswered={(right) => onQuick(card, right)} onNext={onNext} />
      </div>
    </Frame>
  );
}

const CONFETTI = ["#7c66dc", "#10b981", "#38bdf8", "#f59e0b", "#f43f5e", "#a855f7"];

/** Celebratory confetti burst on strong sessions. */
export function Confetti({ n = 26 }: { n?: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3">
      {Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.3;
        const dist = 90 + ((i * 53) % 110);
        return (
          <span
            key={i}
            className="confetti-bit"
            style={{
              background: CONFETTI[i % CONFETTI.length],
              animationDelay: `${(i % 5) * 30}ms`,
              ["--dx" as string]: `${Math.cos(angle) * dist}px`,
              ["--dy" as string]: `${Math.sin(angle) * dist - 40}px`,
              ["--rot" as string]: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
            }}
          />
        );
      })}
    </span>
  );
}

/** Periodic telemetry checkpoint inside the swipe feed. */
export function Checkpoint({ answered, right, streak, xp, active }: { answered: number; right: number; streak: number; xp: number; active: boolean }) {
  const pct = answered ? Math.round((right / answered) * 100) : 0;
  return (
    <div className="relative flex h-full flex-col items-center justify-center px-2 text-center">
      {active && pct >= 70 && <Confetti />}
      <div className="card-hue w-full p-8" data-hue={pct >= 75 ? 1 : 5}>
        <p className="mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-text-2">
          {pct >= 90 ? "High Velocity" : pct >= 70 ? "Strong Momentum" : "Checkpoint"}
        </p>
        <p className="mono mt-3 text-[3.5rem] font-semibold leading-none tracking-tight text-accent">+{xp}</p>
        <p className="ui mt-2 text-[0.9375rem] font-medium text-text-2">
          XP earned · <span className="mono text-text">{answered}</span> answered · <span className="mono text-text">{pct}%</span> accuracy
        </p>
        {streak > 0 && (
          <p className="mono mx-auto mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#f97316]/30 bg-[#f97316]/10 px-3.5 py-1.5 text-[0.8125rem] font-semibold text-[#f97316]">
            <Flame className="size-3.5 fill-current" aria-hidden="true" />
            {streak}-day streak
          </p>
        )}
        <div className="mt-7 flex flex-col items-center gap-3 border-t border-border pt-5">
          <p className="ui flex items-center gap-1.5 text-[0.8125rem] font-medium text-text-2">
            <ChevronsUp className="size-4 animate-bounce text-accent" aria-hidden="true" /> Scroll or press <kbd className="kbd">↓</kbd> to continue
          </p>
          <Link href="/home" className="btn-soft ui inline-flex h-9 items-center rounded-lg px-4 text-[0.8125rem] font-medium text-text-2 hover:text-text">
            Done for now
          </Link>
        </div>
      </div>
    </div>
  );
}
