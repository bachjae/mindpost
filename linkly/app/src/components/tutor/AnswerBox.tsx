"use client";
import { useRef, useState } from "react";
import { Send } from "lucide-react";
import { MicButton } from "../MicButton";
import { cn } from "@/lib/util";

/** Text input with mic + send. Enter sends, Shift+Enter makes a new line. */
export function AnswerBox({
  onSubmit,
  disabled,
  placeholder = "Type or say your answer…",
  autoFocus,
  chips,
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  chips?: { label: string; onClick: () => void; disabled?: boolean }[];
}) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  const send = () => {
    const t = text.trim();
    if (!t || disabled) return;
    onSubmit(t);
    setText("");
    setInterim("");
  };

  return (
    <div className="border-t-2 border-border bg-surface p-3">
      {!!chips?.length && (
        <div className="mb-2 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={c.disabled || disabled}
              onClick={c.onClick}
              className="min-h-10 rounded-full border-2 border-border bg-surface px-4 py-1 text-left text-sm font-extrabold text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text disabled:opacity-40"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <MicButton onText={(t) => setText((cur) => (cur ? cur + " " : "") + t)} onInterim={setInterim} />
        <label className="sr-only" htmlFor="answer-box">
          Your answer
        </label>
        <textarea
          id="answer-box"
          ref={ref}
          autoFocus={autoFocus}
          rows={1}
          value={interim ? `${text} ${interim}`.trim() : text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="max-h-36 min-h-12 flex-1 resize-none rounded-2xl border-2 border-border bg-surface-2 px-4 py-3 text-base font-semibold placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none disabled:opacity-60"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <button
          type="button"
          onClick={send}
          disabled={disabled || !text.trim()}
          aria-label="Send answer"
          className={cn("btn-3d flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary transition-opacity [--lip:var(--primary-lip)] disabled:opacity-40")}
        >
          <Send className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
      </div>
    </div>
  );
}
