"use client";
import { useState } from "react";
import { CheckCircle, XCircle } from "@phosphor-icons/react";
import { cn } from "@/lib/util";

const QUESTIONS = [
  {
    q: "Which pigment absorbs light inside the chloroplast?",
    options: ["Stomata", "Chlorophyll", "Glucose"],
    answer: 1,
    why: "Chlorophyll absorbs mostly red and blue light, and reflects green.",
  },
  {
    q: "When a central bank raises its policy rate, what usually moves first?",
    options: ["Short-term borrowing costs rise", "Long-run output grows", "The money supply doubles"],
    answer: 0,
    why: "Overnight rates between banks reprice almost immediately. Spending and prices follow later.",
  },
  {
    q: "What happens when water vapour rises and cools?",
    options: ["It becomes groundwater", "It runs off into rivers", "It condenses into clouds"],
    answer: 2,
    why: "Cooling turns vapour into tiny droplets. Those droplets form clouds.",
  },
];

/** A few sample questions, marked on the spot, so a visitor can feel how practice works. */
export function TryQuiz() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const { q, options, answer, why } = QUESTIONS[i];
  const right = picked === answer;

  return (
    <figure aria-label="Try a sample question" className="relative isolate">
      <span aria-hidden className="disc -left-8 -top-5 size-44 bg-[var(--pop-3)] sm:size-60" />
      <span aria-hidden className="disc -bottom-8 -right-6 size-36 bg-[var(--pop-5)] sm:size-52" />
      <div className="frost relative rounded-[1.75rem] px-5 py-6 [@media(max-width:40rem)_and_(max-height:44rem)]:py-4 sm:px-12 sm:py-12 short:py-9 tiny:py-5">
      <div className="mx-auto max-w-lg">
        <p className="text-[0.8125rem] text-muted">
          Sample question {i + 1} of {QUESTIONS.length}
        </p>
        <p className="mt-2 serif text-[1.625rem] leading-tight [@media(max-width:40rem)_and_(max-height:44rem)]:text-[1.4375rem]">{q}</p>
        <ul className="mt-4 space-y-2">
          {options.map((o, n) => {
            const state = picked === null ? "idle" : n === answer ? "right" : n === picked ? "wrong" : "dim";
            return (
              <li key={o}>
                <button
                  type="button"
                  disabled={picked !== null}
                  onClick={() => setPicked(n)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left text-[0.9375rem] transition-colors",
                    state === "idle" && "border-border-strong bg-surface/60 hover:bg-surface",
                    state === "right" && "border-duo-text bg-duo-soft text-duo-text",
                    state === "wrong" && "border-miss-text bg-miss-soft text-miss-text",
                    state === "dim" && "border-border text-muted",
                  )}
                >
                  {o}
                  {state === "right" && <CheckCircle weight="fill" className="size-5 shrink-0" aria-label="Right answer" />}
                  {state === "wrong" && <XCircle weight="fill" className="size-5 shrink-0" aria-label="Your answer" />}
                </button>
              </li>
            );
          })}
        </ul>
        {/* Room is kept for the answer so the page doesn't jump. */}
        <div className="mt-4 flex min-h-26 [@media(min-width:64rem)_and_(max-height:40rem)]:mt-3 [@media(min-width:64rem)_and_(max-height:40rem)]:min-h-12 flex-col items-start justify-between gap-3 sm:min-h-16 sm:flex-row">
          <p role="status" className="text-[0.875rem] text-text-2">
            {picked === null ? "Pick an answer." : `${right ? "Right." : "Not quite."} ${why}`}
          </p>
          {picked !== null && (
            <button
              type="button"
              onClick={() => {
                setI((i + 1) % QUESTIONS.length);
                setPicked(null);
              }}
              className="h-10 shrink-0 rounded-full bg-primary px-5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              Next
            </button>
          )}
        </div>
      </div>
      </div>
    </figure>
  );
}
