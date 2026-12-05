"use client";
// One review question: the question in the middle of the window, its answers below, and the buttons at the bottom,
// where the verdict appears too. Everything is in the flow of the page, so the verdict can never sit on an answer.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react";
import { Art3D, hueFor } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { artFor } from "@/components/NotebookArt";
import { sameAnswer, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn, tidyQuestion } from "@/lib/util";
import { useRecordAnswer } from "./QuickQuestion";
import { OptionBody, optionClass, pill, textButton, type OptionState } from "./Stage";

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
    const xp = record(q, right, run);
    setResult({ right, xp, gaveUp });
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
    <div data-testid="review-question" data-kind={q.kind} className="flex flex-1 flex-col">
      <div className="animate-rise my-auto py-4 low:py-1">
        {/* One white card holds the question and its answers, so the screen reads as one thing, not words in space. */}
        <div className="rounded-[1.75rem] border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(29,26,22,0.04),0_12px_32px_-16px_rgba(29,26,22,0.18)] sm:p-8 low:p-4">
          <div className="ui flex min-w-0 items-center gap-3 border-b border-border pb-4 text-[0.875rem] text-text-2 low:pb-3">
            {nb && <Art3D name={artFor(nb)} eager className="size-9 shrink-0" />}
            <span className="min-w-0 flex-1 truncate">{q.kind === "choice" ? q.topic : `${q.topic}, which term is this?`}</span>
            <span className="shrink-0 rounded-full bg-[var(--track)] px-2.5 py-1 text-[0.75rem] font-medium text-text-2">{tag}</span>
          </div>

          {q.kind === "choice" ? (
            <>
              <h2 className={cn("serif mt-5 leading-[1.2]! low:mt-3", size)}>{tidyQuestion(q.question)}</h2>
              <ul className="mt-6 grid gap-2.5 low:mt-4 low:gap-2">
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
                        title={`Press ${i + 1}`}
                        onClick={() => setPicked(i)}
                        className={optionClass(state)}
                      >
                        <OptionBody state={state} index={i}>
                          {o}
                        </OptionBody>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="ui mt-4 hidden text-[0.8125rem] text-muted [@media(pointer:fine)]:sm:block">Press 1 to {q.options.length} to choose, Enter to check.</p>
            </>
          ) : (
            <>
              <h2 className="sr-only">Which term is this?</h2>
              <p data-hue={nb ? hueFor(nb) : 0} className={cn("serif mt-5 rounded-2xl bg-[var(--bg)] px-5 py-5 leading-[1.3]! sm:px-6 sm:py-6 low:mt-3 low:py-4", size)}>
                {q.prompt}
              </p>
              <label className={cn("field mt-3 flex h-14 items-center gap-3 px-5", result && (result.right ? "field-right" : "field-wrong"))}>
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
                  className="ui h-full min-w-0 flex-1 bg-transparent text-[1.0625rem] text-inherit placeholder:text-muted focus:outline-none! disabled:opacity-100"
                />
                {result &&
                  (result.right ? (
                    <CheckCircle weight="fill" aria-hidden className="animate-check size-6 shrink-0" />
                  ) : (
                    <XCircle weight="fill" aria-hidden className="animate-check size-6 shrink-0" />
                  ))}
              </label>
            </>
          )}
        </div>
      </div>

      {/* The buttons, then the verdict, in the same place. Room is kept for it when the window has any to spare. */}
      <div ref={dockRef} className="flex shrink-0 scroll-mb-4 flex-col justify-end pt-2 [@media(min-height:46rem)]:min-h-44 [@media(min-height:46rem)]:sm:min-h-28">
        {!result ? (
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => mark(true)} className={cn(textButton, "-ml-3.5 h-12")}>
              Don&apos;t know
            </button>
            <button type="button" onClick={() => mark()} disabled={!ready} title="Press Enter" className={cn(pill, "max-sm:flex-1 sm:min-w-44")}>
              Check
            </button>
          </div>
        ) : (
          <div role="status" className="frost animate-pop-in flex flex-col gap-4 rounded-[1.75rem] p-4 sm:flex-row sm:items-center sm:gap-6 sm:py-5 sm:pl-5 sm:pr-5 low:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <Icon3D name={result.right ? (run >= 2 ? "flame" : "spark") : "bulb"} className="animate-check size-11 sm:size-13" />
              <div className="min-w-0 flex-1">
                <p className={cn("serif leading-[1.2]", !result.right && answerText.length > 40 ? "text-[1.125rem]" : "text-[1.375rem]", result.right ? "text-duo-text" : "text-text")}>
                  {result.right ? (
                    run >= 2 ? (
                      `${run + 1} in a row.`
                    ) : (
                      "Nice."
                    )
                  ) : (
                    <>
                      <span className="text-text-2">{result.gaveUp ? "The answer:" : "Correct answer:"}</span> {answerText}
                    </>
                  )}
                  {result.xp > 0 && <span className="ml-2.5 whitespace-nowrap font-sans text-[0.8125rem] tracking-normal text-text-2">+{result.xp} XP</span>}
                </p>
                {q.kind === "choice" && q.why && <p className="ui mt-0.5 text-[0.875rem] leading-snug text-text-2">{q.why}</p>}
              </div>
            </div>
            <button ref={continueRef} type="button" onClick={onContinue} title="Press Enter" className={cn(pill, "sm:min-w-36")}>
              {continueLabel}
              <ArrowRight className="size-4" weight="bold" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
