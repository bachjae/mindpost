"use client";
// A quick question, in a lesson, a feed card or the pop quiz: marked on the spot (no AI call) and scheduled.
import { noteStudy } from "@/lib/methods";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react";
import { fx } from "@/lib/fx";
import { sameAnswer, wrongPickNote, type PopQuestion } from "@/lib/pop";
import { studyText } from "@/lib/notebook";
import { schedule } from "@/lib/srs";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn, recordStudy, tidyQuestion, typeset } from "@/lib/util";
import { xpFor } from "@/lib/xp";
import { OptionBody, optionClass, pill, ruledList, textButton, type OptionState } from "./Stage";

/** Record an answer: the item is scheduled, the day counts it, and points are added. Returns the points earned. */
export function useRecordAnswer() {
  const { updateNotebook, updateProfile } = useLinkly();
  return useCallback(
    (q: PopQuestion, right: boolean, run = 0): number => {
      const now = new Date();
      const rating = right ? 3 : 1;
      updateNotebook(q.nbId, (cur) =>
        q.kind === "choice"
          ? { ...cur, updatedAt: now.toISOString(), quiz: (cur.quiz ?? []).map((x) => (x.id === q.id ? { ...x, card: schedule(x.card, rating, now) } : x)) }
          : { ...cur, updatedAt: now.toISOString(), flashcards: (cur.flashcards ?? []).map((x) => (x.id === q.id ? { ...x, card: schedule(x.card, rating, now) } : x)) },
      );
      const bonus = right ? Math.min(5, Math.max(0, run - 1)) : 0;
      updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: right ? 1 : 0, xp: bonus }), q.kind === "choice" ? "questions" : "typing", [{ id: q.id, right }]));
      fx(right ? "right" : "wrong");
      return xpFor(right, run);
    },
    [updateNotebook, updateProfile],
  );
}

export function QuickQuestion({
  q,
  onAnswered,
  onNext,
  nextLabel = "Next",
  run = 0,
  autoFocus = false,
  big = false,
}: {
  q: PopQuestion;
  /** Called once, when the answer is marked. */
  onAnswered?: (right: boolean, xp: number) => void;
  /** Shows a button to move on once answered. */
  onNext?: () => void;
  nextLabel?: string;
  /** Right answers in a row before this one (for the bonus). */
  run?: number;
  autoFocus?: boolean;
  /** Larger type, for a full-screen card. */
  big?: boolean;
}) {
  const record = useRecordAnswer();
  const { getNotebook } = useLinkly();
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<{ right: boolean; xp: number; gaveUp?: boolean } | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (result && onNext) nextRef.current?.focus({ preventScroll: true });
  }, [result, onNext]);

  // Focus the answer field on desktop when active so typing starts immediately.
  useEffect(() => {
    if (autoFocus && !result && window.matchMedia?.("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  const mark = (right: boolean, gaveUp = false) => {
    if (result) return;
    const xp = record(q, right, run);
    setResult({ right, xp, gaveUp });
    onAnswered?.(right, xp);
  };

  // Keys: 1-4 (or A-D) choose an option.
  useEffect(() => {
    if (q.kind !== "choice" || result || !autoFocus) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const i = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
      if (i >= 0 && i < q.options.length) {
        e.preventDefault();
        setPicked(i);
        mark(i === q.answer);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, result, autoFocus]);

  const nb = getNotebook(q.nbId);
  const pickedNote = result && !result.right && !result.gaveUp && q.kind === "choice" && picked !== null && nb ? wrongPickNote(q.question, q.options[picked], studyText(nb)) : null;
  const why = q.kind === "choice" ? (pickedNote ?? q.why) : result && !result.right && typed.trim() ? `You wrote \u201c${typed.trim()}\u201d.` : "";
  // The verdict and the way on share one line where they fit. Room for them is kept on the large card, so it doesn't jump.
  const after = (
    <div className={cn("flex flex-col justify-end", big && "min-h-24 low:min-h-0")}>
      {/* Until it's answered, the room kept for the verdict says how to answer. */}
      {!result && big && q.kind === "choice" && (
        <p className="ui text-center text-[0.8125rem] text-muted low:hidden">
          Pick one<span className="hidden pointer-fine:inline"> or press 1 to {q.options.length}</span>
        </p>
      )}
      {result && (
        <div className="animate-pop-in flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
          <div className={cn("min-w-0 flex-1", why ? "basis-52" : "basis-36")}>
            <p role="status" className={cn("flex items-center gap-2 text-[1rem] font-medium", result.right ? "text-duo-text" : "text-miss-text")}>
              {result.right ? <CheckCircle weight="fill" aria-hidden className="size-5 shrink-0" /> : <XCircle weight="fill" aria-hidden className="size-5 shrink-0" />}
              {result.right ? "Right" : result.gaveUp ? "Here it is" : "Not quite"}
              <span className="text-[0.8125rem] font-normal text-text-2">+{result.xp} XP</span>
            </p>
            {why && <p className="mt-1 text-[0.875rem] leading-snug text-text-2">{why}</p>}
          </div>
          {onNext && (
            <button ref={nextRef} type="button" onClick={onNext} className={cn(pill, "ml-auto h-11 px-6")}>
              {nextLabel} <ArrowRight className="size-4" weight="bold" aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (q.kind === "choice") {
    const long = q.question.length > 130;
    return (
      <div className="flex flex-col gap-4 low:gap-3" data-testid="quick-question" data-kind="choice">
        {/* Keep <p> first inside quick-question for E2E question lookup */}
        <p className={cn("serif leading-[1.2] text-balance", big ? (long ? "text-[1.375rem] sm:text-[1.5rem]" : "text-[1.5rem] sm:text-[1.75rem] low:text-[1.375rem]") : "text-[1.25rem]")}>
          {tidyQuestion(q.question)}
        </p>
        {/* On the large card the rows run edge to edge, numbered, like the review screen. */}
        <ul className={big ? "-mx-5 divide-y divide-border border-y border-border sm:-mx-9" : ruledList}>
          {q.options.map((o, i) => {
            const isAnswer = i === q.answer;
            const state: OptionState = !result ? "idle" : isAnswer ? "right" : i === picked ? "wrong" : "dim";
            return (
              <li key={i} className={cn(state === "dim" && (big ? "low:hidden" : "hidden"))}>
                <button
                  type="button"
                  disabled={!!result}
                  aria-pressed={picked === i}
                  title={autoFocus ? `Press ${i + 1}` : undefined}
                  onClick={() => {
                    setPicked(i);
                    mark(isAnswer);
                  }}
                  data-state={state}
                  className={optionClass(state, big ? "px-5! sm:px-9! sm:text-[1rem]" : undefined)}
                >
                  <OptionBody state={state} index={big ? i : undefined}>
                    {typeset(o)}
                  </OptionBody>
                </button>
              </li>
            );
          })}
        </ul>
        {after}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4 low:gap-3"
      data-testid="quick-question"
      data-kind="type"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) mark(sameAnswer(typed, q.answer));
      }}
    >
      <div>
        <p className="text-[0.875rem] text-text-2">Which term is this?</p>
        <p className={cn("serif mt-1.5 leading-[1.3]", big ? "text-[1.5rem] sm:text-[1.625rem]" : "text-[1.1875rem]")}>{q.prompt}</p>
      </div>
      {!result ? (
        <>
          <input
            value={typed}
            ref={inputRef}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Your answer"
            placeholder="Type the term"
            className="field ui h-13 w-full px-5 text-[1rem] placeholder:text-muted"
          />
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => mark(false, true)} className={cn(textButton, "-ml-3.5 h-11")}>
              Don’t know
            </button>
            <button type="submit" disabled={!typed.trim()} title="Press Enter" className={cn(pill, "h-11 min-w-32")}>
              Check
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={cn("field animate-pop-in flex min-h-13 items-center px-5 py-2 text-[1.125rem]", result.right ? "field-right" : "")}>{q.answer}</p>
          {after}
        </>
      )}
    </form>
  );
}
