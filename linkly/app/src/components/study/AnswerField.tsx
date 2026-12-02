"use client";
import { useState } from "react";
import { MicButton } from "../MicButton";
import { cn } from "@/lib/util";

/** A precision writing area you can also dictate into. Dictated text is appended cleanly. */
export function AnswerField({
  value,
  onChange,
  onSubmit,
  placeholder = "Type your answer, or dictate it…",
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
    <div className={cn("flex items-start gap-2.5", className)}>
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
          className="block w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed text-text transition-all placeholder:text-muted hover:border-border-strong focus:border-accent focus:ring-3 focus:ring-accent-soft focus:outline-none! disabled:opacity-55"
          style={{ fieldSizing: "content", minHeight: `${rows * 1.65 + 1.4}rem` } as React.CSSProperties}
        />
      </label>
      {!disabled && <MicButton onText={add} onInterim={setInterim} label="Dictate your answer" size="lg" />}
    </div>
  );
}
