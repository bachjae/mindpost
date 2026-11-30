"use client";
// One question in answering mode, laid out like a language-app lesson: a big question, chunky answer tiles,
// a Check button pinned to the bottom, then a green or red panel with the answer and Continue.
// Marked on the spot (no AI call) and scheduled for review through the same hook as the quick question.
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { sameAnswer, type PopQuestion } from "@/lib/pop";
import { cn } from "@/lib/util";
import { useRecordAnswer } from "./QuickQuestion";

type Result = { right: boolean; xp: number; gaveUp: boolean };

export function LessonQuestion({
  q,
  run = 0,
  onAnswered,
  onContinue,
  continueLabel = "Continue",
}: {
  q: PopQuestion;
  /** Right answers in a row before this one (for the bonus). */
  run?: number;
  /** Called once, when the answer is marked. */
  onAnswered?: (right: boolean, xp: number) => void;
  onContinue: () => void;
  continueLabel?: string;
}) {
  const record = useRecordAnswer();
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const ready = q.kind === "choice" ? picked !== null : typed.trim().length > 0;

  const mark = (gaveUp = false) => {
    if (result) return;
    const right = !gaveUp && (q.kind === "choice" ? picked === q.answer : sameAnswer(typed, q.answer));
    const xp = record(q, right, run);
    setResult({ right, xp, gaveUp });
    onAnswered?.(right, xp);
  };

  useEffect(() => {
    if (result) continueRef.current?.focus({ preventScroll: true });
  }, [result]);
  useEffect(() => {
    if (q.kind === "type" && window.matchMedia?.("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, [q.kind]);

  // Keys: 1-4 pick an answer, Enter checks, then continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = (e.target as HTMLElement).closest("input, textarea");
      if (e.key === "Enter" && !e.shiftKey) {
        if ((e.target as HTMLElement).closest("button")) return;
        e.preventDefault();
        if (result) onContinue();
        else if (ready) mark();
        return;
      }
      if (inField || result || q.kind !== "choice") return;
      const i = "1234".indexOf(e.key);
      if (i >= 0 && i < q.options.length) setPicked(i);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const answerText = q.kind === "choice" ? q.options[q.answer] : q.answer;

  return (
    <div data-testid="review-question" data-kind={q.kind}>
      <p className="ui flex items-center gap-2 text-[0.8125rem] font-bold text-text-2">
        {q.fresh && <span className="rounded-md bg-pick-soft px-2 py-0.5 text-[0.75rem] text-pick">NEW</span>}
        <span className="truncate">{q.topic}</span>
      </p>

      {q.kind === "choice" ? (
        <>
          <h2 className="mt-3 text-[1.5rem] leading-snug sm:text-[1.875rem]">{q.question}</h2>
          <ul className="mt-7 grid gap-3">
            {q.options.map((o, i) => {
              const state = !result ? (picked === i ? "picked" : "idle") : i === q.answer ? "right" : i === picked ? "wrong" : "dim";
              return (
                <li key={i}>
                  <button
                    type="button"
                    disabled={!!result}
                    aria-pressed={picked === i}
                    data-state={state}
                    onClick={() => setPicked(i)}
                    className={cn("tile-duo ui flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left text-[1rem] font-semibold leading-snug sm:text-[1.0625rem]", state === "dim" && "opacity-50", state === "wrong" && "animate-shake")}
                  >
                    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg border-2 border-current/25 text-[0.8125rem] font-bold opacity-70">
                      {state === "right" ? <Check className="size-4" strokeWidth={3} /> : state === "wrong" ? <X className="size-4" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">{o}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          <h2 className="mt-3 text-[1.5rem] sm:text-[1.875rem]">Which term is this?</h2>
          <p className="sheet mt-6 p-5 text-[1.0625rem] font-medium leading-relaxed sm:text-[1.125rem]">{q.prompt}</p>
          <label className="mt-5 block">
            <span className="sr-only">Your answer</span>
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={!!result}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Type the term"
              className={cn(
                "ui h-16 w-full rounded-2xl border-2 border-b-4 bg-surface px-5 text-[1.125rem] font-semibold placeholder:font-medium placeholder:text-muted focus:border-pick focus:outline-none!",
                result ? (result.right ? "border-duo bg-duo-soft text-duo-text" : "border-miss bg-miss-soft text-miss-text") : "border-border",
              )}
            />
          </label>
        </>
      )}

      {/* The bar along the bottom: Check, then the verdict and Continue. */}
      <div
        className={cn("fixed inset-x-0 bottom-0 z-30 border-t-2 pb-[env(safe-area-inset-bottom)]", !result ? "border-border bg-surface" : result.right ? "border-transparent bg-duo-soft" : "border-transparent bg-miss-soft")}
        role={result ? "status" : undefined}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-7">
          {!result ? (
            <>
              <button type="button" onClick={() => mark(true)} className="btn-duo-quiet ui hidden h-12 px-6 text-[0.875rem] sm:block">
                Don&apos;t know
              </button>
              <div className="flex gap-3 sm:contents">
                <button type="button" onClick={() => mark(true)} className="btn-duo-quiet ui h-12 px-4 text-[0.8125rem] sm:hidden">
                  Don&apos;t know
                </button>
                <button type="button" onClick={() => mark()} disabled={!ready} className="btn-duo ui h-12 flex-1 px-8 text-[0.9375rem] sm:w-44 sm:flex-none">
                  Check
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex min-w-0 items-start gap-4">
                <span className={cn("animate-check hidden size-16 shrink-0 items-center justify-center rounded-pill bg-surface sm:flex", result.right ? "text-duo-text" : "text-miss-text")}>
                  {result.right ? <Check className="size-9" strokeWidth={3.5} aria-hidden /> : <X className="size-9" strokeWidth={3.5} aria-hidden />}
                </span>
                <div className={cn("min-w-0", result.right ? "text-duo-text" : "text-miss-text")}>
                  <p className="ui text-[1.375rem] font-extrabold leading-tight">{result.right ? (run >= 2 ? `${run + 1} in a row!` : "Nice!") : result.gaveUp ? "Here's the answer:" : "Correct answer:"}</p>
                  {!result.right && <p className="ui mt-1 text-[1rem] font-semibold">{answerText}</p>}
                  {q.kind === "choice" && q.why && <p className="ui mt-1 text-[0.875rem] font-medium opacity-80">{q.why}</p>}
                </div>
              </div>
              <button ref={continueRef} type="button" onClick={onContinue} className={cn("ui h-12 shrink-0 px-8 text-[0.9375rem] sm:w-44", result.right ? "btn-duo" : "btn-duo-red")}>
                {continueLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
