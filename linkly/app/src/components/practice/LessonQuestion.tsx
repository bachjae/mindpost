"use client";
// One review question in a single reading column: where it's from, the question, its answers as bordered rows, and the
// buttons under a hairline at the bottom, where the verdict appears too. Everything is in the flow of the page, so the verdict can never sit on an answer.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react";
import { sameAnswer, spelledRight, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { asSentence, cn, tidyQuestion } from "@/lib/util";
import { useRecordAnswer } from "./QuickQuestion";
import { pill, textButton, type OptionState } from "./Stage";

type Result = { right: boolean; xp: number; gaveUp: boolean; streak: number };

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
  const { getNotebook } = useLinkly();
  const nb = getNotebook(q.nbId);
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const ready = q.kind === "choice" ? picked !== null : typed.trim().length > 0;

  const mark = (gaveUp = false) => {
    if (result) return;
    const right = !gaveUp && (q.kind === "choice" ? picked === q.answer : sameAnswer(typed, q.answer));
    const xp = record(q, right, run, gaveUp);
    // The parent bumps `run` as soon as this is answered, so the streak shown is fixed here.
    setResult({ right, xp, gaveUp, streak: right ? run + 1 : 0 });
    onAnswered?.(right, xp);
  };

  useEffect(() => {
    if (!result) return;
    continueRef.current?.focus({ preventScroll: true });
    // Only moves the page when a long question has pushed the verdict below the window.
    dockRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [result]);
  useEffect(() => {
    if (q.kind === "type" && window.matchMedia?.("(pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
  }, [q.kind]);

  // Keys: 1-4 pick an answer, Enter checks, then continues.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = (e.target as HTMLElement).closest("input, textarea");
      if (e.key === "Enter" && !e.shiftKey) {
        // A focused button answers Enter itself, except an answer tile: after a click on an answer, Enter checks it.
        const button = (e.target as HTMLElement).closest("button");
        if (button && !(button.hasAttribute("data-option") && !result)) return;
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

  const tag = q.key.endsWith("-again") ? "Second try" : q.fresh ? "New" : "Review";
  const answerText = q.kind === "choice" ? q.options[q.answer] : q.answer;
  const asked = q.kind === "choice" ? q.question : q.prompt;
  // With a lot to read, a phone drops the answers that no longer matter once it's marked.
  const full = q.kind === "choice" && asked.length + q.options.join("").length > 260;
  const size =
    asked.length > 220 ? "text-[1.25rem] sm:text-[1.375rem]" : asked.length > 130 ? "text-[1.375rem] sm:text-[1.625rem] low:text-[1.25rem]" : "text-[1.625rem] sm:text-[2rem] low:text-[1.5rem]";

  return (
    <div data-testid="review-question" data-kind={q.kind} className="mx-auto flex w-full max-w-[40rem] flex-1 flex-col sm:justify-center sm:pb-[6svh]">
      <div className="animate-rise my-auto py-6 sm:my-0 low:py-2">
        <p className="ui flex min-w-0 items-center gap-2 text-[0.8125rem] text-text-2">
          <span className="min-w-0 truncate">{nb ? nb.title : q.topic}</span>
          <span aria-hidden className="text-muted">
            /
          </span>
          <span className="shrink-0 font-medium text-text">{tag}</span>
        </p>

        {q.kind === "choice" ? (
          <>
            <h2 className={cn("serif mt-3 text-pretty leading-[1.2]! tracking-[-0.01em] low:mt-2", size)}>{tidyQuestion(q.question)}</h2>
            <ul className="mt-7 grid gap-2 low:mt-4" aria-label="Answers">
              {q.options.map((o, i) => {
                const state: OptionState = !result ? (picked === i ? "picked" : "idle") : i === q.answer ? "right" : i === picked ? "wrong" : "dim";
                return (
                  <li key={i} className={cn(state === "dim" && (full ? "max-sm:hidden" : "max-sm:[@media(max-height:50rem)]:hidden"))}>
                    <button
                      type="button"
                      data-option={i}
                      disabled={!!result}
                      aria-pressed={picked === i}
                      data-state={state}
                      title={result ? undefined : `Press ${i + 1}`}
                      onClick={() => setPicked(i)}
                      className={choiceClass(state)}
                    >
                      <Mark state={state} />
                      <span className="min-w-0 flex-1">{asSentence(o)}</span>
                      {!result && (
                        <kbd aria-hidden className="hidden size-6 shrink-0 items-center justify-center rounded-md border border-border font-sans text-[0.75rem] text-muted [@media(pointer:fine)]:flex">
                          {i + 1}
                        </kbd>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
            <h2 className="sr-only">Which term is this?</h2>
            <p className="ui mt-3 text-[0.875rem] text-text-2">{q.topic}. Which term is this?</p>
            <p className={cn("serif mt-4 rounded-xl border border-border bg-surface px-5 py-5 leading-[1.3]! sm:px-6 low:py-4", size)}>{q.prompt}</p>
            <label className={cn("field mt-3 flex h-13 items-center gap-3 rounded-xl! px-4", result && (result.right ? "field-right" : "field-wrong"))}>
              <span className="sr-only">Your answer</span>
              <input
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!!result}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={result ? "No answer" : "Type the term"}
                className="ui h-full min-w-0 flex-1 bg-transparent text-[1rem] text-inherit placeholder:text-muted focus:outline-none! disabled:opacity-100"
              />
              {result &&
                (result.right ? <CheckCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" /> : <XCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" />)}
            </label>
          </>
        )}
      </div>

      {/* The buttons, then the verdict, in the same place. On a phone they sit at the bottom, in reach of a thumb; on a wider screen
         they follow the answers, so the question, answers and buttons read as one block. Room is kept for the verdict. */}
      <div ref={dockRef} className="flex shrink-0 scroll-mb-4 flex-col justify-end pt-4 sm:justify-start sm:pt-6 [@media(min-height:46rem)]:min-h-36 [@media(min-height:46rem)]:sm:min-h-28">
        {!result ? (
          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
            <button type="button" onClick={() => mark(true)} className={cn(textButton, "-ml-3.5 h-11")}>
              Don&apos;t know
            </button>
            <div className="flex items-center gap-4">
              {q.kind === "choice" && <span className="ui hidden text-[0.8125rem] text-muted [@media(pointer:fine)]:sm:inline">Enter to check</span>}
              <button type="button" onClick={() => mark()} disabled={!ready} title="Press Enter" className={cn(pill, "h-11 max-sm:flex-1 sm:min-w-36")}>
                Check
              </button>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className={cn(
              "animate-pop-in flex flex-col gap-4 rounded-xl border px-4 py-4 sm:flex-row sm:items-center sm:gap-6 sm:pl-5 low:gap-3",
              result.right ? "border-duo-text/25 bg-duo-soft" : "border-miss-text/25 bg-miss-soft",
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {result.right ? (
                <CheckCircle weight="fill" aria-hidden className="animate-check mt-0.5 size-5 shrink-0 text-duo-text" />
              ) : (
                <XCircle weight="fill" aria-hidden className="animate-check mt-0.5 size-5 shrink-0 text-miss-text" />
              )}
              <div className="ui min-w-0 flex-1">
                <p className={cn("text-[0.9375rem] font-semibold", result.right ? "text-duo-text" : "text-miss-text")}>
                  {result.right ? (result.streak >= 3 ? `Correct, ${result.streak} in a row` : "Correct") : result.gaveUp ? "Here's the answer" : "Not quite"}
                  {result.xp > 0 && <span className="ml-2 font-normal text-text-2">+{result.xp} XP</span>}
                </p>
                {result.right && q.kind === "type" && !spelledRight(typed, q.answer) && <p className="mt-0.5 text-[0.9375rem] text-text">Spelled {q.answer}</p>}
                {!result.right && !(q.kind === "choice" && q.why?.toLowerCase().includes(answerText.toLowerCase())) && <p className="mt-0.5 text-[0.9375rem] text-text">{asSentence(answerText)}</p>}
                {q.kind === "choice" && q.why && <p className="mt-1 text-[0.875rem] leading-snug text-text-2">{q.why}</p>}
              </div>
            </div>
            <button ref={continueRef} type="button" onClick={onContinue} title="Press Enter" className={cn(pill, "h-11 sm:min-w-32")}>
              {continueLabel}
              <ArrowRight className="size-4" weight="bold" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** A choice row, as in shadcn's radio choice cards: a bordered row that darkens its border when picked. */
const choiceClass = (state: OptionState) =>
  cn(
    "ui flex min-h-13 w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-[0.9375rem] leading-snug transition-[border-color,background-color,box-shadow] sm:text-[1rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text",
    state === "idle" && "border-border bg-surface hover:border-border-strong",
    state === "picked" && "border-text bg-surface font-medium ring-1 ring-text",
    state === "right" && "border-duo-text/40 bg-duo-soft font-medium text-duo-text",
    state === "wrong" && "animate-shake border-miss-text/40 bg-miss-soft text-miss-text",
    state === "dim" && "border-border bg-surface/60 text-muted",
  );

/** The circle at the start of a row: empty, filled when picked, a tick or a cross once marked. */
function Mark({ state }: { state: OptionState }) {
  if (state === "right") return <CheckCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" />;
  if (state === "wrong") return <XCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" />;
  return (
    <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors", state === "picked" ? "border-text" : "border-border-strong")}>
      {state === "picked" && <span className="size-2.5 rounded-full bg-text" />}
    </span>
  );
}
