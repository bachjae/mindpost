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
    <div className="border-t border-border bg-surface p-3">
      {!!chips?.length && (
        <div className="mb-2 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={c.disabled || disabled}
              onClick={c.onClick}
              className="min-h-9 rounded-2xl border-2 border-border bg-surface px-3.5 py-1 text-left text-sm font-bold text-text-2 hover:border-border-strong hover:bg-surface-2 disabled:opacity-40"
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
          className="max-h-36 min-h-12 flex-1 resize-none rounded-3xl border-2 border-border bg-bg px-4 py-3 text-[15px] focus:border-primary focus:outline-none disabled:opacity-60"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
        <button
          type="button"
          onClick={send}
          disabled={disabled || !text.trim()}
          aria-label="Send answer"
          className={cn("btn-3d flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition-opacity [--btn-edge:var(--primary-deep)] disabled:opacity-40")}
        >
          <Send className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
