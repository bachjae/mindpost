"use client";
import { useState } from "react";
import { MicButton } from "../MicButton";
import { cn } from "@/lib/util";

/** A writing area you can also talk into. Dictated text is added at the end. */
export function AnswerField({
  value,
  onChange,
  onSubmit,
  placeholder = "Type your answer, or dictate it",
  rows = 3,
  autoFocus,
  disabled,
  label = "Your answer",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  /** Enter sends (Shift+Enter makes a new line) when given. */
  onSubmit?: () => void;
  placeholder?: string;
  rows?: number;
  autoFocus?: boolean;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  const [interim, setInterim] = useState("");
  const add = (t: string) => onChange(value.trim() ? `${value.trim()} ${t}` : t);
  return (
    <div className={cn("flex items-start gap-2", className)}>
      <label className="min-w-0 flex-1">
        <span className="sr-only">{label}</span>
        <textarea
          value={interim ? `${value} ${interim}`.trim() : value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (onSubmit && e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit();
            }
          }}
          rows={rows}
          autoFocus={autoFocus}
          disabled={disabled}
          placeholder={placeholder}
          className="block w-full resize-y rounded-[3px] border border-border-strong bg-surface px-3.5 py-3 text-base leading-relaxed text-text placeholder:text-muted focus:border-ink focus:outline-none focus:ring-1 focus:ring-ink disabled:opacity-60"
          style={{ fieldSizing: "content", minHeight: `${rows * 1.7 + 1.5}rem` } as React.CSSProperties}
        />
      </label>
      {!disabled && <MicButton onText={add} onInterim={setInterim} label="Dictate your answer" />}
    </div>
  );
}
