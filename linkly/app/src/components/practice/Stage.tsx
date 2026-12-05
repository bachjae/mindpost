"use client";
// The parts every answering screen is built from: the window-filling stage, the answer rows, the buttons and the finish.
import { CheckCircle, RadioButton, XCircle } from "@phosphor-icons/react";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { asSentence, cn } from "@/lib/util";

/** Near-black pill. While it waits for an answer it stays in place, but light. */
export const pill =
  "ui inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-7 text-[0.9375rem] font-medium text-on-primary transition-[background-color,color,transform] hover:bg-primary-hover active:scale-[0.985] disabled:pointer-events-none disabled:bg-[var(--track)] disabled:text-text-2";
/** The other choice beside it. */
export const quietPill =
  "ui inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--track)] px-6 text-[0.9375rem] font-medium text-text transition-colors hover:bg-surface-3 disabled:opacity-60";
/** A choice that is only words. */
export const textButton =
  "ui inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[0.875rem] text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text disabled:pointer-events-none disabled:text-muted";

/** Fills the window under AppShell's `focus` mode (see `.stage` in globals.css). One solid disc sits behind the glass. */
export function Stage({
  hue = 0,
  wide,
  disc = true,
  className,
  children,
  ...props
}: {
  hue?: number;
  wide?: boolean;
  disc?: boolean;
} & React.ComponentProps<"div">) {
  return (
    <div data-hue={hue} className={cn("stage", wide && "stage-wide", className)} {...props}>
      {disc && <span aria-hidden className="disc -right-16 top-[48%] size-44 sm:-right-20 sm:size-64 low:size-40" />}
      {children}
    </div>
  );
}

export type OptionState = "idle" | "picked" | "right" | "wrong" | "dim";

/** What goes inside an answer row: the words, and what became of it. */
export function OptionBody({ state, index, children }: { state: OptionState; index?: number; children: React.ReactNode }) {
  return (
    <>
      {index !== undefined && (
        <kbd
          aria-hidden
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg border font-sans text-[0.8125rem] font-medium tabular-nums transition-colors",
            state === "picked" ? "border-transparent bg-[var(--accent)] text-white" : "border-border bg-[var(--bg)] text-text-2",
          )}
        >
          {index + 1}
        </kbd>
      )}
      <span className="min-w-0 flex-1">{typeof children === "string" ? asSentence(children) : children}</span>
      <span aria-hidden className="flex size-6 shrink-0 items-center justify-center">
        {state === "right" ? (
          <CheckCircle weight="fill" className="animate-check size-6" />
        ) : state === "wrong" ? (
          <XCircle weight="fill" className="animate-check size-6" />
        ) : state === "picked" ? (
          <RadioButton weight="fill" className="size-5" />
        ) : null}
      </span>
    </>
  );
}

/** A list of answers: one card, ruled between rows, like the question screen. */
export const ruledList = "divide-y divide-border overflow-hidden rounded-[1.25rem] border border-border bg-surface";

/** One answer row inside a `ruledList`. */
export const optionClass = (state: OptionState, className?: string) =>
  cn(
    "ui flex min-h-13 w-full items-center gap-3 px-4 py-3 text-left text-[0.9375rem] leading-snug transition-colors sm:px-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text disabled:cursor-default",
    state === "idle" && "hover:bg-[var(--bg)]",
    state === "picked" && "bg-[var(--bg)] font-medium",
    state === "right" && "bg-duo-soft font-medium text-duo-text",
    state === "wrong" && "animate-shake bg-miss-soft text-miss-text",
    state === "dim" && "text-muted",
    className,
  );

const CONFETTI = ["var(--pop-0)", "var(--pop-1)", "var(--pop-2)", "var(--pop-3)", "var(--pop-4)", "var(--orange)"];

/** A burst of paper, once. */
export function Confetti({ n = 26 }: { n?: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3">
      {Array.from({ length: n }, (_, i) => {
        const angle = (i / n) * Math.PI * 2 + (i % 3) * 0.3;
        const dist = 90 + ((i * 53) % 110);
        return (
          <span
            key={i}
            className="confetti-bit"
            style={{
              background: CONFETTI[i % CONFETTI.length],
              animationDelay: `${(i % 5) * 30}ms`,
              ["--dx" as string]: `${Math.cos(angle) * dist}px`,
              ["--dy" as string]: `${Math.sin(angle) * dist - 40}px`,
              ["--rot" as string]: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
            }}
          />
        );
      })}
    </span>
  );
}

/** The end of a sitting: one glass panel, one object, what you did, and where to go. */
export function Finish({
  icon,
  title,
  line,
  celebrate,
  children,
  actions,
  hue = 4,
  className,
  ...props
}: {
  icon: Icon3DName;
  title: string;
  line?: React.ReactNode;
  celebrate?: boolean;
  actions: React.ReactNode;
  hue?: number;
} & Omit<React.ComponentProps<"div">, "title">) {
  return (
    <div className={cn("relative my-auto w-full py-4 low:py-1", className)} {...props}>
      <span aria-hidden className="disc -right-10 -top-6 -z-10 size-44 sm:-right-20 sm:-top-16 sm:size-72" style={{ background: `var(--pop-${hue})` }} />
      <div className="frost animate-pop-in relative rounded-[2rem] px-6 pb-7 pt-8 text-center sm:px-12 sm:pb-10 sm:pt-10 low:pb-6 low:pt-6">
        {celebrate && <Confetti />}
        <Icon3D name={icon} className="mx-auto size-28 sm:size-36 low:size-24" />
        <h1 className="mt-4 text-[2.25rem] sm:text-[3rem] low:text-[2rem]">{title}</h1>
        {line && <p className="mx-auto mt-3 max-w-md text-[1rem] text-text-2">{line}</p>}
        {children}
        <div className="mt-7 flex flex-col-reverse justify-center gap-2.5 sm:flex-row low:mt-5">{actions}</div>
      </div>
    </div>
  );
}

/** A number and what it counts, beside a small rendered icon. */
export function Tally({ icon, children }: { icon: Icon3DName; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.9375rem] tabular-nums text-text">
      <Icon3D name={icon} className="size-7" />
      {children}
    </span>
  );
}
