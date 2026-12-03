"use client";
// Inline & full-card quick question: marked on the spot (no AI call), scheduled via FSRS,
// with Raycast keycap badges and crisp emerald/rose feedback.
import { noteStudy } from "@/lib/methods";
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

  const verdict = result && (
    <div
      className={cn(
        "ui animate-pop-in flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[0.9375rem] font-semibold",
        result.right
          ? "border-[#10b981]/30 bg-[#10b981]/10 text-duo-text"
          : "border-[#f43f5e]/30 bg-[#f43f5e]/10 text-miss-text",
      )}
      role="status"
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-md text-white",
          result.right ? "bg-[#10b981]" : "bg-[#f43f5e]",
        )}
      >
        {result.right ? <Check className="size-3.5" strokeWidth={2.75} /> : <X className="size-3.5" strokeWidth={2.75} />}
      </span>
      <span>{result.right ? "Right" : result.gaveUp ? "Here it is" : "Not quite"}</span>
      <span className="mono ml-auto rounded-md border border-border bg-surface px-2 py-0.5 text-[0.75rem] font-semibold text-text">
        +{result.xp} XP
      </span>
    </div>
  );

  const next = result && onNext && (
    <button
      ref={nextRef}
      type="button"
      onClick={onNext}
      className={cn(
        "ui flex h-11 w-full items-center justify-center gap-2 rounded-xl text-[0.875rem] font-semibold text-white transition-all active:scale-[0.98]",
        result && !result.right
          ? "bg-[#be123c] shadow-[0_4px_14px_-4px_rgba(244,63,94,0.4)] hover:brightness-105"
          : "btn-accent",
      )}
    >
      {nextLabel} <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
    </button>
  );

  if (q.kind === "choice") {
    return (
      <div className="flex flex-col gap-3.5" data-testid="quick-question" data-kind="choice">
        {/* Keep <p> first inside quick-question for E2E question lookup */}
        <p className={cn("font-display font-semibold leading-snug tracking-tight", big ? "text-[1.4375rem] sm:text-[1.5625rem]" : "text-[1.0625rem]")}>
          {q.question}
        </p>
        <ul className="flex flex-col gap-2">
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
                  className={cn(
                    "tile-duo ui flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left text-[0.9375rem] font-medium leading-snug",
                    state === "wrong" && "animate-shake",
                    state === "dim" && "opacity-45",
                  )}
                >
                  {state === "right" ? (
                    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#10b981] text-white">
                      <Check className="size-3.5" strokeWidth={2.75} />
                    </span>
                  ) : state === "wrong" ? (
                    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#f43f5e] text-white">
                      <X className="size-3.5" strokeWidth={2.75} />
                    </span>
                  ) : (
                    <kbd aria-hidden="true" className="kbd flex size-6 shrink-0 items-center justify-center p-0 text-[0.75rem] font-semibold">
                      {i + 1}
                    </kbd>
                  )}
                  <span className="min-w-0 flex-1">{o}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {verdict}
        {result && q.why && <p className="read animate-pop-in text-[0.875rem] leading-relaxed text-text-2">{q.why}</p>}
        {next}
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      data-testid="quick-question"
      data-kind="type"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) mark(sameAnswer(typed, q.answer));
      }}
    >
      <div className="ui flex items-center justify-between gap-2 text-[0.75rem] font-medium text-text-2">
        <span>Which term is this?</span>
        {!result && (
          <kbd aria-hidden="true" className="kbd hidden sm:inline-block">
            ↵
          </kbd>
        )}
      </div>
      <p className={cn("read leading-relaxed text-text", big ? "text-[1.25rem]" : "text-[1rem]")}>{q.prompt}</p>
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
            placeholder="Type the term…"
            className="ui h-12 w-full rounded-xl border border-border bg-surface px-4 text-[1rem] font-medium transition-all placeholder:text-muted hover:border-border-strong focus:border-accent focus:ring-3 focus:ring-accent-soft focus:outline-none!"
          />
          <div className="ui flex items-center gap-2">
            <button
              type="submit"
              disabled={!typed.trim()}
              className="btn-accent flex h-11 flex-1 items-center justify-center rounded-xl text-[0.875rem] font-semibold transition-all disabled:pointer-events-none disabled:opacity-40"
            >
              Check
            </button>
            <button
              type="button"
              onClick={() => mark(false, true)}
              className="btn-soft h-11 rounded-xl px-4 text-[0.8125rem] font-medium text-text-2 hover:text-text"
            >
              Don&apos;t know
            </button>
          </div>
        </>
      ) : (
        <>
          <p
            className={cn(
              "animate-pop-in rounded-xl border px-4 py-3 font-display text-[1.25rem] font-semibold leading-snug",
              result.right
                ? "border-[#10b981]/35 bg-[#10b981]/10 text-duo-text"
                : "border-border bg-surface-2 text-text",
            )}
          >
            {q.answer}
          </p>
          {!result.right && typed.trim() && <p className="ui text-[0.8125rem] text-text-2">You wrote &ldquo;{typed.trim()}&rdquo;.</p>}
          {verdict}
          {next}
        </>
      )}
    </form>
  );
}
