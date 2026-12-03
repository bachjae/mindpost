"use client";
// Focused review question card: keyboard-first Raycast/Linear study surface with crisp 1px borders,
// .kbd keycaps, frosted-glass bottom action dock, and refined emerald/rose verdict banner.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { Flame, Sparkles } from "@/components/Icon3D";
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
      {/* Only the question animates: a transform on an ancestor of the dock would stop it being fixed to the viewport. */}
      <div className="animate-rise">
        <div className="ui flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-[0.8125rem] font-medium text-text-2">
            {q.fresh && (
              <span className="mono inline-flex items-center gap-1 rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-accent">
                <Sparkles className="size-3" strokeWidth={2} aria-hidden="true" />
                New
              </span>
            )}
            <span className="truncate">{q.topic}</span>
          </div>
          <span aria-hidden="true" className="hidden shrink-0 items-center gap-1.5 text-[0.75rem] text-muted sm:inline-flex">
            {q.kind === "choice" && (
              <>
                <kbd className="kbd">1</kbd>
                <span>–</span>
                <kbd className="kbd">{q.options.length}</kbd>
                <span className="mx-0.5">·</span>
              </>
            )}
            <kbd className="kbd">↵</kbd>
          </span>
        </div>

        {q.kind === "choice" ? (
          <>
            <h2 className="mt-3.5 text-[1.5rem] font-semibold leading-snug tracking-tight sm:text-[1.75rem]">{q.question}</h2>
            <ul className="mt-6 grid gap-2.5">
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
                      className={cn(
                        "tile-duo ui group flex min-h-14 w-full items-center gap-3.5 px-4 py-3 text-left text-[0.9375rem] font-medium leading-snug sm:text-[1rem]",
                        state === "dim" && "opacity-45",
                        state === "wrong" && "animate-shake",
                      )}
                    >
                      {state === "right" ? (
                        <span
                          aria-hidden="true"
                          className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#10b981] text-white shadow-xs"
                        >
                          <Check className="size-3.5" strokeWidth={2.75} />
                        </span>
                      ) : state === "wrong" ? (
                        <span
                          aria-hidden="true"
                          className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#f43f5e] text-white shadow-xs"
                        >
                          <X className="size-3.5" strokeWidth={2.75} />
                        </span>
                      ) : (
                        <kbd
                          aria-hidden="true"
                          className={cn(
                            "kbd flex size-6 shrink-0 items-center justify-center p-0 text-[0.75rem] font-semibold transition-colors",
                            picked === i && "border-accent! bg-accent! text-on-accent!",
                          )}
                        >
                          {i + 1}
                        </kbd>
                      )}
                      <span className="min-w-0 flex-1">{o}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <h2 className="mt-3.5 text-[1.5rem] font-semibold tracking-tight sm:text-[1.75rem]">Which term is this?</h2>
            <p className="sheet mt-5 p-5 text-[1.0625rem] leading-relaxed text-text sm:p-6 sm:text-[1.125rem]">{q.prompt}</p>
            <label className="mt-4 block">
              <span className="sr-only">Your answer</span>
              <input
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!!result}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Type the term…"
                className={cn(
                  "ui h-13 w-full rounded-xl border bg-surface px-4 text-[1.0625rem] font-medium transition-all placeholder:text-muted focus:border-accent focus:ring-3 focus:ring-accent-soft focus:outline-none!",
                  result
                    ? result.right
                      ? "border-[#10b981]/50 bg-[#10b981]/10 text-duo-text"
                      : "border-[#f43f5e]/50 bg-[#f43f5e]/10 text-miss-text"
                    : "border-border hover:border-border-strong",
                )}
              />
            </label>
          </>
        )}
      </div>

      {/* Frosted-glass bottom action & verdict dock */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl transition-colors",
          !result
            ? "border-border bg-surface/82"
            : result.right
              ? "border-[#10b981]/30 bg-[color-mix(in_srgb,#10b981_12%,var(--surface))]"
              : "border-[#f43f5e]/30 bg-[color-mix(in_srgb,#f43f5e_12%,var(--surface))]",
        )}
        role={result ? "status" : undefined}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-3.5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5">
          {!result ? (
            <>
              <button
                type="button"
                onClick={() => mark(true)}
                className="btn-soft ui hidden h-11 rounded-xl px-5 text-[0.875rem] font-medium text-text-2 hover:text-text sm:inline-flex sm:items-center"
              >
                Don&apos;t know
              </button>
              <div className="flex gap-2.5 sm:contents">
                <button
                  type="button"
                  onClick={() => mark(true)}
                  className="btn-soft ui inline-flex h-11 items-center justify-center rounded-xl px-4 text-[0.8125rem] font-medium text-text-2 sm:hidden"
                >
                  Don&apos;t know
                </button>
                <button
                  type="button"
                  onClick={() => mark()}
                  disabled={!ready}
                  className="btn-accent ui inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-7 text-[0.875rem] font-semibold transition-all disabled:pointer-events-none sm:w-44 sm:flex-none"
                >
                  Check
                  <kbd aria-hidden="true" className="kbd hidden border-white/25 bg-white/15 text-white sm:inline-block">
                    ↵
                  </kbd>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex min-w-0 items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    "animate-check mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border",
                    result.right
                      ? "border-[#10b981]/40 bg-[#10b981]/15 text-duo-text"
                      : "border-[#f43f5e]/40 bg-[#f43f5e]/15 text-miss-text",
                  )}
                >
                  {result.right ? <Check className="size-5" strokeWidth={2.75} /> : <X className="size-5" strokeWidth={2.75} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={cn(
                        "ui text-[1.0625rem] font-semibold leading-snug",
                        result.right ? "text-duo-text" : "text-miss-text",
                      )}
                    >
                      {result.right ? (run >= 2 ? `${run + 1} in a row!` : "Nice!") : result.gaveUp ? "Here's the answer:" : "Correct answer:"}
                    </p>
                    {result.xp > 0 && (
                      <span className="mono inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[0.75rem] font-semibold text-text">
                        {run >= 2 && result.right && <Flame className="size-3 text-warn" aria-hidden="true" />}
                        +{result.xp} XP
                      </span>
                    )}
                  </div>
                  {!result.right && <p className="ui mt-1 text-[0.9375rem] font-semibold text-text">{answerText}</p>}
                  {q.kind === "choice" && q.why && <p className="ui mt-1 text-[0.875rem] leading-relaxed text-text-2">{q.why}</p>}
                </div>
              </div>
              <button
                ref={continueRef}
                type="button"
                onClick={onContinue}
                className={cn(
                  "ui inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-7 text-[0.875rem] font-semibold text-white transition-all active:scale-[0.98] sm:w-44",
                  result.right
                    ? "bg-[#047857] shadow-[0_4px_14px_-4px_rgba(16,185,129,0.45)] hover:brightness-105"
                    : "bg-[#be123c] shadow-[0_4px_14px_-4px_rgba(244,63,94,0.45)] hover:brightness-105",
                )}
              >
                {continueLabel}
                <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
