"use client";
// One review question as one card, like the app's other cards: the notebook it's from, the question, its answers as ruled rows,
// and a footer for the buttons, where the verdict appears too. The verdict never sits on an answer.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react";
import { sameAnswer, spelledRight, wrongPickNote, type PopQuestion } from "@/lib/pop";
import { studyText } from "@/lib/notebook";
import { inSentence } from "@/lib/types";
import { useLinkly } from "@/lib/store/StoreProvider";
import { asSentence, cn, tidyQuestion, typeset } from "@/lib/util";
import { useRecordAnswer } from "./QuickQuestion";
import { pill, textButton, type OptionState } from "./Stage";
import { Art3D } from "@/components/Art3D";
import { artFor } from "@/components/NotebookArt";

type Result = { right: boolean; xp: number; gaveUp: boolean; streak: number };

export function LessonQuestion({
  q,
  run = 0,
  onAnswered,
  onContinue,
  continueLabel = "Continue",
  missNote,
}: {
  q: PopQuestion;
  /** Right answers in a row before this one (for the bonus). */
  run?: number;
  /** Called once, when the answer is marked. */
  onAnswered?: (right: boolean, xp: number) => void;
  onContinue: () => void;
  continueLabel?: string;
  /** Said under a miss, when the question will be asked again (so a round that grows by one isn't a surprise). */
  missNote?: string;
}) {
  const record = useRecordAnswer();
  const { getNotebook } = useLinkly();
  const nb = getNotebook(q.nbId);
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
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
  // A wrong pick on "Which term means …?" learns what the picked term is; the question already says what the answer is.
  const pickedNote = result && !result.right && !result.gaveUp && q.kind === "choice" && picked !== null && nb ? wrongPickNote(q.question, q.options[picked], studyText(nb)) : null;
  const asked = q.kind === "choice" ? q.question : q.prompt;
  // With a lot to read, a phone drops the answers that no longer matter once it's marked.
  const full = q.kind === "choice" && asked.length + q.options.join("").length > 260;
  const size =
    asked.length > 220 ? "text-[1.25rem] sm:text-[1.375rem]" : asked.length > 130 ? "text-[1.375rem] sm:text-[1.625rem] low:text-[1.25rem]" : "text-[1.625rem] sm:text-[2rem] low:text-[1.5rem]";

  return (
    <div data-testid="review-question" data-kind={q.kind} className="mx-auto flex w-full max-w-[40rem] flex-1 flex-col">
      {/* Held near the top, a short way under the progress bar, so the card reads as the page's content, not a dialog floating mid-window. */}
      <div aria-hidden className="max-h-[9vh] min-h-3 flex-1" />
      {/* One card, built like the app's other cards: the notebook's object and name, the question, the answers as ruled rows, and a footer for the buttons and the verdict. */}
      <section className="animate-rise overflow-hidden rounded-[1.75rem] border border-border bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
        <div className="px-5 pb-5 pt-4 sm:px-7 sm:pb-7 sm:pt-5 low:pb-4">
          <div className="ui flex min-w-0 items-center gap-2.5 text-[0.875rem]">
            {nb && <Art3D name={artFor(nb)} eager className="size-9 shrink-0" />}
            <span className="min-w-0 flex-1 truncate font-medium">{nb ? nb.title : q.topic}</span>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium", tag === "New" ? "bg-[var(--tint-1)] text-text" : "bg-[var(--track)] text-text-2")}>{tag}</span>
          </div>
          {q.kind === "choice" ? (
            <h2 className={cn("serif mt-4 text-pretty! leading-[1.2]! tracking-[-0.01em] low:mt-3", size)}>{tidyQuestion(q.question)}</h2>
          ) : (
            <>
              <h2 className="sr-only">Which term is this?</h2>
              <p className="ui mt-4 text-[0.875rem] text-text-2">{q.topic && q.topic !== nb?.title ? `${q.topic}. ` : ""}Which term is this?</p>
              <p className={cn("serif mt-2 leading-[1.3]!", size)}>{q.prompt}</p>
              <label className={cn("field mt-5 flex h-14 items-center gap-3 rounded-2xl! px-4", result && (result.right ? "field-right" : "field-wrong"))}>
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
                  (result.right ? (
                    <CheckCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" />
                  ) : (
                    <XCircle weight="fill" aria-hidden className="animate-check size-5 shrink-0" />
                  ))}
              </label>
            </>
          )}
        </div>

        {q.kind === "choice" && (
          <ul className="divide-y divide-border border-t border-border" aria-label="Answers">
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
                    <Key state={state} n={i + 1} />
                    <span className="min-w-0 flex-1">{typeset(asSentence(o))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* The card's footer: the buttons, and the verdict in their place once it's marked. */}
        <div
          className={cn(
            "border-t px-5 py-4 transition-colors duration-300 sm:px-7 low:py-3",
            !result ? "border-border" : result.right ? "border-duo-text/25 bg-duo-soft" : "border-miss-text/25 bg-miss-soft",
          )}
        >
          {!result ? (
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => mark(true)} className={cn(textButton, "-ml-3.5 h-12")}>
                Don’t know
              </button>
              <button type="button" onClick={() => mark()} disabled={!ready} title="Press Enter" className={checkButton}>
                Check
              </button>
            </div>
          ) : (
            <div role="status" className="animate-pop-in flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {result.right ? (
                  <CheckCircle weight="fill" aria-hidden className="animate-check mt-0.5 size-6 shrink-0 text-duo-text" />
                ) : (
                  <XCircle weight="fill" aria-hidden className="animate-check mt-0.5 size-6 shrink-0 text-miss-text" />
                )}
                <div className="ui min-w-0 flex-1">
                  <p className={cn("text-[1rem] font-semibold", result.right ? "text-duo-text" : "text-miss-text")}>
                    {result.right ? (result.streak >= 3 ? `Correct, ${result.streak} in a row` : "Correct") : result.gaveUp ? "Here’s the answer" : "Not quite"}
                    {result.right && result.xp > 0 && <span className="ml-2 font-normal text-text-2">+{result.xp} XP</span>}
                  </p>
                  {result.right && q.kind === "type" && !spelledRight(typed, q.answer) && <p className="mt-0.5 text-[0.9375rem] text-text">Spelled {q.answer}</p>}
                  {!result.right && (pickedNote || !(q.kind === "choice" && q.why?.toLowerCase().includes(answerText.toLowerCase()))) && (
                    <p className="mt-0.5 text-[0.9375rem] text-text">{pickedNote ? <>It’s {typeset(inSentence(answerText, nb ? studyText(nb) : undefined))}.</> : typeset(asSentence(answerText))}</p>
                  )}
                  {pickedNote ? (
                    <p className="mt-1 text-[0.875rem] leading-snug text-text-2">{typeset(pickedNote)}</p>
                  ) : (
                    q.kind === "choice" && q.why && <p className="mt-1 text-[0.875rem] leading-snug text-text-2">{typeset(q.why)}</p>
                  )}
                  {!result.right && missNote && <p className="mt-1.5 text-[0.8125rem] font-medium text-text-2">{missNote}</p>}
                </div>
              </div>
              <button ref={continueRef} type="button" onClick={onContinue} title="Press Enter" className={cn(pill, "h-12 max-sm:w-full sm:min-w-36")}>
                {continueLabel}
                <ArrowRight className="size-4" weight="bold" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </section>
      <div aria-hidden className="min-h-3 flex-[4]" />
    </div>
  );
}

/** Dark when it can be pressed; before an answer is picked, an outlined pill with quiet words, so it reads as waiting rather than broken. */
const checkButton =
  "ui inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-primary px-8 text-[0.9375rem] font-medium text-on-primary transition-[background-color,color,box-shadow,transform] hover:bg-primary-hover active:scale-[0.985] max-sm:flex-1 sm:min-w-40 disabled:pointer-events-none disabled:bg-transparent disabled:text-muted disabled:shadow-[inset_0_0_0_1.5px_var(--border-strong)]";

/** An answer row, ruled like the app's lists: a key to press, then the words. Picked shades the row and fills the key; marked rows tint. */
const choiceClass = (state: OptionState) =>
  cn(
    "ui flex min-h-14 w-full items-center gap-4 px-5 py-3.5 text-left text-[0.9375rem] leading-snug transition-colors sm:px-7 sm:text-[1rem] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text",
    state === "idle" && "hover:bg-[var(--bg)]",
    state === "picked" && "bg-[var(--bg)] font-medium",
    state === "right" && "bg-duo-soft font-medium text-duo-text",
    state === "wrong" && "animate-shake bg-miss-soft text-miss-text",
    state === "dim" && "text-muted",
  );

/** The key at the start of a row: its number (press it), filled when picked, a tick or a cross once marked. */
function Key({ state, n }: { state: OptionState; n: number }) {
  if (state === "right") return <CheckCircle weight="fill" aria-hidden className="animate-check size-7 shrink-0" />;
  if (state === "wrong") return <XCircle weight="fill" aria-hidden className="animate-check size-7 shrink-0" />;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-lg text-[0.8125rem] font-semibold tabular-nums transition-colors",
        state === "picked" ? "bg-text text-bg" : state === "dim" ? "border border-border text-muted" : "border border-border-strong text-text-2",
      )}
    >
      {n}
    </span>
  );
}
