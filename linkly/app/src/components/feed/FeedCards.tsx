"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CheckCircle, X, XCircle } from "@phosphor-icons/react";
import { Art3D, hueFor } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { artFor } from "@/components/NotebookArt";
import type { FeedCard } from "@/lib/feed";
import { useLinkly } from "@/lib/store/StoreProvider";
import { asSentence, cn, typeset } from "@/lib/util";
import { QuickQuestion } from "../practice/QuickQuestion";
import { Confetti, OptionBody, optionClass, pill, Tally, textButton, type OptionState } from "../practice/Stage";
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

/** The card's surroundings: which notebook it is from, two ways out of it, and room for its buttons. */
function Frame({ card, children, rail = true }: { card: FeedCard; children: React.ReactNode; rail?: boolean }) {
  const { getNotebook } = useLinkly();
  const nb = getNotebook(card.nbId);
  return (
    <div className="m-auto flex max-h-full w-full flex-col">
      <div className="ui mb-3 flex h-10 shrink-0 items-center gap-2.5 text-[0.875rem] text-text-2 low:mb-1.5">
        {nb && <Art3D name={artFor(nb)} className="size-9 shrink-0" />}
        <span className="min-w-0 flex-1 truncate">{card.topic}</span>
        {rail && (
          <>
            <Link href={`/nb/${card.nbId}/ask`} aria-label="Talk about this" title="Talk about this" className="frost flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon3D name="mic" className="size-6" />
            </Link>
            <Link href={`/nb/${card.nbId}`} aria-label="Open the notebook" title="Open the notebook" className="frost flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon3D name="notes" className="size-6" />
            </Link>
          </>
        )}
      </div>
      {children}
    </div>
  );
}

const face = "lens flex h-[min(24rem,52dvh)] w-full flex-col rounded-[2rem] p-6 text-left sm:h-[min(26rem,58dvh)] sm:p-9";
/** Serif, and smaller the more there is of it. */
const said = (t: string, small = false) =>
  cn("serif block leading-[1.2]", small || t.length > 160 ? "text-[1.375rem]" : t.length > 90 ? "text-[1.5rem] sm:text-[1.75rem]" : "text-[1.75rem] sm:text-[2.125rem]");

const eyebrow = "ui mb-3 text-[0.8125rem] font-medium tracking-wide text-muted uppercase";

const grade = "ui tile-duo flex h-13 items-center justify-center gap-2 rounded-full! px-3 text-[0.9375rem] font-medium disabled:pointer-events-none";

/** Three ways to say how it went. They appear once the answer does. */
/** Weakest to strongest: Again, Knew it, Easy. */
function GradeDock({ flipped, done, onAgain, onEasy, onGood }: { flipped: boolean; done: boolean; onAgain: () => void; onEasy: () => void; onGood: () => void }) {
  const disabled = !flipped || done;
  return (
    <div className={cn("mt-4 grid shrink-0 grid-cols-3 gap-2.5 transition-opacity low:mt-3", !flipped && "invisible opacity-0")}>
      <button type="button" aria-label="Didn’t know it" title="Left arrow" disabled={disabled} onClick={onAgain} className={cn(grade, "text-miss-text!")}>
        <X aria-hidden className="size-4" weight="bold" />
        <span aria-hidden>Again</span>
      </button>
      <button type="button" aria-label="Knew it" title="Right arrow" disabled={disabled} onClick={onGood} className={cn(grade, "text-duo-text!")}>
        <Check aria-hidden className="size-4" weight="bold" />
        <span aria-hidden>Knew it</span>
      </button>
      <button type="button" aria-label="Too easy" title="Up arrow" disabled={disabled} onClick={onEasy} className={grade}>
        <span aria-hidden>Easy</span>
      </button>
    </div>
  );
}

/** Two sides of a swipe, as buttons. */
function TwoWays({ left, right, onLeft, onRight }: { left: string; right: string; onLeft: () => void; onRight: () => void }) {
  return (
    <div className="mt-4 grid shrink-0 grid-cols-2 gap-2.5 low:mt-3">
      <button type="button" title="Left arrow" onClick={onLeft} className={grade}>
        {left}
      </button>
      <button type="button" title="Right arrow" onClick={onRight} className={grade}>
        {right}
      </button>
    </div>
  );
}

function Verdict({ right, children, onNext }: { right: boolean; children?: React.ReactNode; onNext?: () => void }) {
  return (
    <div className="animate-pop-in mt-5 border-t border-border pt-5" role="status">
      <p className={cn("ui flex items-center gap-2 text-[1.0625rem] font-medium", right ? "text-duo-text" : "text-miss-text")}>
        {right ? <CheckCircle weight="fill" aria-hidden className="size-6" /> : <XCircle weight="fill" aria-hidden className="size-6" />}
        {right ? "Right" : "Not quite"}
      </p>
      {children && <p className="mt-2 text-[1rem] leading-relaxed text-text">{children}</p>}
      {onNext && <NextButton onNext={onNext} />}
    </div>
  );
}

function NextButton({ onNext }: { onNext: () => void }) {
  return (
    <div className="mt-4 flex justify-end">
      <button type="button" onClick={onNext} title="Down arrow" className={cn(pill, "h-11 px-6")}>
        Next
        <ArrowRight className="size-4" weight="bold" aria-hidden />
      </button>
    </div>
  );
}

/** A card with two sides: tap or press Space to turn it, then swipe, tap or use the arrow keys to grade it. */
function TwoSided({
  card,
  active,
  onGrade,
  onNext,
  front,
  back,
  backLabel,
  shownLabel,
  ...rest
}: CardProps & { card: FeedCard; front: string; back: string; backLabel: string; shownLabel?: string; "data-testid"?: string }) {
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState<Grade | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  const { getNotebook } = useLinkly();
  const nb = getNotebook(card.nbId);
  const give = (g: Grade) => {
    if (done) return;
    setDone(g);
    onGrade(card, g);
    setTimeout(onNext, 450);
  };
  useKeys(active, {
    space: () => setFlipped((f) => !f),
    left: () => (flipped ? fling.current?.("left") : setFlipped(true)),
    right: () => (flipped ? fling.current?.("right") : setFlipped(true)),
    up: () => flipped && give("easy"),
  });
  return (
    <Frame card={card}>
      <Swipeable enabled={flipped && !done} onSwipe={(d) => give(d === "right" ? "good" : "again")} left="Again" right="Knew it" controlRef={fling} className="min-h-0">
        <button type="button" onClick={() => setFlipped(true)} aria-label={flipped ? shownLabel : "Show the answer"} data-hue={nb ? hueFor(nb) : 0} className={face} data-testid={rest["data-testid"]}>
          {/* The glass itself can't scroll (its glow hangs over the edge), so a long answer scrolls inside it. */}
          <span className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto">
            <span className={cn(said(front, flipped), !flipped && "my-auto")}>{typeset(front)}</span>
            {flipped && (
              <span className="animate-rise mt-5 block border-t border-border pt-5">
                <span className="ui block text-[0.875rem] text-text-2">{backLabel}</span>
                <span className="mt-1.5 block text-[1.0625rem] leading-relaxed">{typeset(asSentence(back))}</span>
              </span>
            )}
          </span>
          {!flipped && (
            <span aria-hidden="true" className="ui mt-3 block text-[0.875rem] text-text-2">
              Tap to see the answer
            </span>
          )}
        </button>
      </Swipeable>
      <GradeDock flipped={flipped} done={!!done} onAgain={() => fling.current?.("left")} onEasy={() => give("easy")} onGood={() => fling.current?.("right")} />
    </Frame>
  );
}

/** One connection between two ideas. */
export function FlipCard(p: CardProps & { card: Extract<FeedCard, { kind: "flip" }> }) {
  return <TwoSided {...p} front={p.card.question} back={p.card.answer} backLabel="From your notes" shownLabel="Answer shown" />;
}

/** A flashcard from the study set. */
export function QACard(p: CardProps & { card: Extract<FeedCard, { kind: "card" }> }) {
  return <TwoSided {...p} front={p.card.front} back={p.card.back} backLabel="Answer" data-testid="flashcard" />;
}

/** Swipe right if true, left if false. */
export function TrueFalseCard({ card, active, onGrade, onNext }: CardProps & { card: Extract<FeedCard, { kind: "truefalse" }> }) {
  const [answer, setAnswer] = useState<boolean | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  const right = answer !== null && answer === card.truth;
  const choose = (v: boolean) => {
    if (answer !== null) return;
    setAnswer(v);
    onGrade(card, v === card.truth ? "good" : "again");
    if (v === card.truth) setTimeout(onNext, 900);
  };
  useKeys(active, { left: () => fling.current?.("left"), right: () => fling.current?.("right") });
  return (
    <Frame card={card}>
      {answer === null ? (
        <>
          <Swipeable enabled onSwipe={(d) => choose(d === "right")} left="False" right="True" controlRef={fling} className="min-h-0">
            <div data-hue={2} className={face}>
              <p className={eyebrow}>True or false?</p>
              <p className={cn(said(card.statement), "my-auto")}>{typeset(card.statement)}</p>
            </div>
          </Swipeable>
          <TwoWays left="False" right="True" onLeft={() => fling.current?.("left")} onRight={() => fling.current?.("right")} />
        </>
      ) : (
        <div className="lens rounded-[2rem] p-6 sm:p-9" data-hue={2}>
          <p className={said(card.statement, true)}>{typeset(card.statement)}</p>
          <p className="ui mt-2 text-[0.9375rem] text-text-2">
            You said {answer ? "true" : "false"}. It is {card.truth ? "true" : "false"}.
          </p>
          <Verdict right={right} onNext={right ? undefined : onNext}>
            {right ? null : card.correction}
          </Verdict>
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
    <Frame card={card}>
      <div className="lens rounded-[2rem] p-6 sm:p-9" data-hue={3}>
        <p className={eyebrow}>Which idea is this?</p>
        <p className={said(card.description)}>{typeset(card.description)}</p>
        <div className="-mx-6 mt-6 divide-y divide-border border-t border-border sm:-mx-9 low:mt-4">
          {card.options.map((o, i) => {
            const state: OptionState = !picked ? "idle" : o === card.answer ? "right" : o === picked ? "wrong" : "dim";
            return (
              <button key={o} type="button" onClick={() => pick(o)} data-state={state} className={optionClass(state, "px-6! sm:px-9!")}>
                <OptionBody state={state} index={i}>
                  {typeset(o)}
                </OptionBody>
              </button>
            );
          })}
        </div>
        {picked && picked !== card.answer && <NextButton onNext={onNext} />}
      </div>
    </Frame>
  );
}

/** Myth or fact? Swipe left for myth. */
export function MythCard({ card, active, onAnswer, onNext }: CardProps & { card: Extract<FeedCard, { kind: "myth" }> }) {
  const [answer, setAnswer] = useState<"myth" | "fact" | null>(null);
  const fling = useRef<((d: SwipeDir) => void) | null>(null);
  useKeys(active, { left: () => fling.current?.("left"), right: () => fling.current?.("right") });
  const choose = (d: SwipeDir) => {
    const s = d === "left" ? "myth" : "fact";
    setAnswer(s);
    onAnswer(card, s === "myth");
  };
  return (
    <Frame card={card}>
      {answer === null ? (
        <>
          <Swipeable enabled onSwipe={choose} left="Myth" right="Fact" controlRef={fling} className="min-h-0">
            <div data-hue={5} className={face}>
              <p className={eyebrow}>Myth or fact?</p>
              <p className={cn(said(card.statement), "my-auto")}>&ldquo;{typeset(card.statement)}&rdquo;</p>
            </div>
          </Swipeable>
          <TwoWays left="Myth" right="Fact" onLeft={() => fling.current?.("left")} onRight={() => fling.current?.("right")} />
        </>
      ) : (
        <div className="lens rounded-[2rem] p-6 sm:p-9" data-hue={5}>
          <p className={cn(said(card.statement, true), "text-muted line-through decoration-1")}>&ldquo;{typeset(card.statement)}&rdquo;</p>
          <Verdict right={answer === "myth"} onNext={onNext}>
            {card.correction}
          </Verdict>
        </div>
      )}
    </Frame>
  );
}

/** A line from the notes: a breather between questions. */
export function FactCard({ card, onNext }: CardProps & { card: Extract<FeedCard, { kind: "fact" }> }) {
  // "Term: what it means" reads as a labelled definition, not a quote.
  const m = card.text.match(/^([^:]{1,40}):\s+(.+)$/);
  const body = m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : card.text;
  return (
    <Frame card={card}>
      <div className={face} data-hue={1}>
        <p className={eyebrow}>{m ? m[1].trim() : "From your notes"}</p>
        <p className={cn(said(body), "my-auto")}>{typeset(body)}</p>
        <NextButton onNext={onNext} />
      </div>
    </Frame>
  );
}

/** A quiz question, or a term to type, inside the feed. */
export function QuickCard({ card, active, onQuick, onNext, run }: CardProps & { card: Extract<FeedCard, { kind: "quick" }> }) {
  const { getNotebook } = useLinkly();
  const nb = getNotebook(card.nbId);
  return (
    <Frame card={card} rail={false}>
      <div data-hue={nb ? hueFor(nb) : 0} className="lens page flex min-h-0 flex-col rounded-[2rem]" data-noswipe>
        <div className="min-h-0 overflow-y-auto px-5 pb-5 pt-6 sm:px-9 sm:pb-7 sm:pt-8 low:py-4">
          <QuickQuestion q={card.q} big autoFocus={active} run={run} onAnswered={(right) => onQuick(card, right)} onNext={onNext} />
        </div>
      </div>
    </Frame>
  );
}

/** Every ten cards: how it's going, and a place to stop. */
export function Checkpoint({ answered, right, streak, xp, active, onNext }: { answered: number; right: number; streak: number; xp: number; active: boolean; onNext: () => void }) {
  const good = answered > 0 && right / answered >= 0.7;
  return (
    <div className="frost relative m-auto w-full rounded-[2rem] px-6 py-9 text-center sm:px-10 low:py-5">
      {active && good && <Confetti />}
      <Icon3D name={good ? "trophy" : "medal"} className="mx-auto size-28 low:size-20" />
      <p className="serif mt-4 text-[2.25rem] leading-tight">{answered ? `${right} of ${answered} right` : "Ten cards seen"}</p>
      <p className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2">
        {xp > 0 && <Tally icon="bolt">+{xp} XP</Tally>}
        {streak > 0 && (
          <Tally icon="flame">
            {streak} {streak === 1 ? "day" : "days"} in a row
          </Tally>
        )}
      </p>
      <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row low:mt-4">
        <button type="button" onClick={onNext} className={pill}>
          Keep going
        </button>
        <Link href="/home" className={textButton}>
          Done for now
        </Link>
      </div>
    </div>
  );
}
