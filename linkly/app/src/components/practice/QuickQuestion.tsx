"use client";
// One question, answered by choosing or by typing. Marked on the spot (no AI call), scheduled for review,
// and worth a few points. The pop quiz, the Home widget and Practice all show questions with this.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { fx } from "@/lib/fx";
import { sameAnswer, type PopQuestion } from "@/lib/pop";
import { schedule } from "@/lib/srs";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn, recordStudy } from "@/lib/util";
import { xpFor } from "@/lib/xp";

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
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: right ? 1 : 0, xp: bonus }));
      fx(right ? "right" : "wrong");
      return xpFor(right, run);
    },
    [updateNotebook, updateProfile],
  );
}

const LETTERS = ["A", "B", "C", "D"];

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
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<{ right: boolean; xp: number; gaveUp?: boolean } | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (result && onNext) nextRef.current?.focus({ preventScroll: true });
  }, [result, onNext]);

  // The cursor goes to the answer box when this is the question in front (with a keyboard; a phone's would cover the question).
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

  const verdict = result && (
    <p className={cn("ui animate-pop-in flex items-center gap-2.5 rounded-2xl px-4 py-3 text-[1.0625rem] font-extrabold", result.right ? "bg-duo-soft text-duo-text" : "bg-miss-soft text-miss-text")} role="status">
      <span className="flex size-8 items-center justify-center rounded-pill bg-surface">
        {result.right ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <X className="size-5" strokeWidth={3} aria-hidden />}
      </span>
      {result.right ? "Right" : result.gaveUp ? "Here it is" : "Not quite"}
      <span className="ml-auto rounded-pill bg-surface px-2.5 py-1 text-[0.75rem] font-extrabold tabular-nums text-[#e5a000]">+{result.xp} XP</span>
    </p>
  );

  const next = result && onNext && (
    <button ref={nextRef} type="button" onClick={onNext} className={cn("ui flex h-12 w-full items-center justify-center gap-2 text-[0.9375rem]", result && !result.right ? "btn-duo-red" : "btn-duo")}>
      {nextLabel} <ArrowRight className="size-[1.125rem]" strokeWidth={2} aria-hidden />
    </button>
  );

  if (q.kind === "choice") {
    return (
      <div className="flex flex-col gap-3" data-testid="quick-question" data-kind="choice">
        <p className={cn("font-display font-bold leading-snug", big ? "text-[1.625rem]" : "text-[1.1875rem]")}>{q.question}</p>
        <ul className="flex flex-col gap-2.5">
          {q.options.map((o, i) => {
            const isAnswer = i === q.answer;
            const state = !result ? "idle" : isAnswer ? "right" : i === picked ? "wrong" : "dim";
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!!result}
                  aria-pressed={picked === i}
                  onClick={() => {
                    setPicked(i);
                    mark(isAnswer);
                  }}
                  data-state={state === "dim" || state === "idle" ? undefined : state}
                  className={cn("tile-duo ui flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left text-[0.9375rem] font-semibold leading-snug", state === "wrong" && "animate-shake", state === "dim" && "opacity-50")}
                >
                  <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-current/25 text-[0.75rem] font-bold opacity-70">
                    {state === "right" ? <Check className="size-4" strokeWidth={2.5} /> : state === "wrong" ? <X className="size-4" strokeWidth={2.5} /> : LETTERS[i]}
                  </span>
                  <span className="min-w-0 flex-1">{o}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {verdict}
        {result && q.why && <p className="read animate-pop-in text-[0.9375rem] text-text-2">{q.why}</p>}
        {next}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      data-testid="quick-question"
      data-kind="type"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) mark(sameAnswer(typed, q.answer));
      }}
    >
      <p className="ui text-[0.8125rem] font-medium text-text-2">Which term is this?</p>
      <p className={cn("read leading-relaxed", big ? "text-[1.375rem]" : "text-[1.0625rem]")}>{q.prompt}</p>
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
            className="ui h-14 w-full rounded-2xl border-2 border-b-4 border-border bg-surface px-4 text-[1.0625rem] font-semibold placeholder:font-medium placeholder:text-muted focus:border-pick focus:outline-none!"
          />
          <div className="ui flex items-center gap-2">
            <button type="submit" disabled={!typed.trim()} className="btn-duo flex h-12 flex-1 items-center justify-center text-[0.9375rem]">
              Check
            </button>
            <button type="button" onClick={() => mark(false, true)} className="btn-duo-quiet h-12 px-4 text-[0.8125rem]">
              Don&apos;t know
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={cn("animate-pop-in rounded-2xl border-2 border-b-4 px-4 py-3 font-display text-[1.375rem] font-bold leading-snug", result.right ? "border-duo bg-duo-soft text-duo-text" : "border-border bg-surface")}>{q.answer}</p>
          {!result.right && typed.trim() && <p className="ui text-[0.875rem] text-text-2">You wrote “{typed.trim()}”.</p>}
          {verdict}
          {next}
        </>
      )}
    </form>
  );
}
