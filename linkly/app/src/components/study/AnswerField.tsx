"use client";
import { useState } from "react";
import { MicButton } from "../MicButton";
import { cn } from "@/lib/util";

/** A place to write that you can also talk to. What you say is added to the end. */
export function AnswerField({
  value,
  onChange,
  onSubmit,
  placeholder = "Type your answer, or say it",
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
    <div className={cn("field relative", disabled && "opacity-60", className)}>
      <label className="block">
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
          className={cn("block w-full resize-none bg-transparent py-4 pl-5 text-[1rem] leading-relaxed text-text placeholder:text-muted focus:outline-none!", disabled ? "pr-5" : "pr-18")}
          style={{ fieldSizing: "content", minHeight: `${rows * 1.65 + 2}rem` } as React.CSSProperties}
        />
      </label>
      {!disabled && <MicButton onText={add} onInterim={setInterim} label="Dictate your answer" className="absolute! bottom-2.5 right-2.5 [&>button]:rounded-full [&>button]:border-0" />}
    </div>
  );
}
