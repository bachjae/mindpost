"use client";
import { Mic, Square } from "lucide-react";
import { useDictation, type DictationMode } from "@/lib/voice/useDictation";
import { cn } from "@/lib/util";
import { Spinner } from "./ui";

export { dictationSupported as speechSupported } from "@/lib/voice/useDictation";

/**
 * On-device dictation button with luminous active voice-orb state and live audio level bars.
 */
export function MicButton({
  onText,
  onInterim,
  onEnd,
  continuous = true,
  mode,
  className,
  size = "md",
  label = "Dictate",
  showLabel = false,
}: {
  onText: (text: string) => void;
  onInterim?: (text: string) => void;
  onEnd?: () => void;
  /** Legacy switch: false = stop at the first pause. Prefer `mode`. */
  continuous?: boolean;
  mode?: DictationMode;
  className?: string;
  size?: "md" | "lg";
  label?: string;
  showLabel?: boolean;
}) {
  const d = useDictation({ onText, onInterim, onEnd, mode: mode ?? (continuous ? "continuous" : "auto") });
  if (!d.supported) return null;
  const listening = d.status === "listening";
  const busy = d.status === "transcribing";
  const downloading = d.loading !== null && d.loading < 1 && d.status !== "idle";
  const note =
    d.error ??
    (downloading
      ? `Getting the speech model, ${Math.round((d.loading ?? 0) * 100)}% (first time only)`
      : busy || (listening && d.writing)
        ? "Writing it down…"
        : listening
          ? "Listening · tap to stop"
          : null);

  return (
    <span className={cn("relative inline-flex shrink-0 items-center gap-2", className)}>
      <button
        type="button"
        onClick={d.toggle}
        aria-pressed={listening}
        aria-label={listening ? "Stop dictating" : label}
        title={listening ? "Stop" : label}
        className={cn(
          "ui relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border transition-all active:scale-[0.97]",
          size === "lg" ? "h-12 min-w-12 px-3.5" : "h-10 min-w-10 px-3",
          listening
            ? "border-accent bg-accent text-on-accent shadow-[0_0_20px_-2px_var(--accent-glow)]"
            : "border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text",
        )}
      >
        {busy ? (
          <Spinner />
        ) : listening ? (
          <Square className="size-3.5 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="size-4.5" strokeWidth={1.85} aria-hidden="true" />
        )}
        {showLabel && <span className="pr-0.5 text-[0.8125rem] font-medium">{listening ? "Stop" : busy ? "Writing" : label}</span>}
        {listening && (
          <span aria-hidden="true" className="flex h-4 items-center gap-[2px]">
            {[0.55, 1, 0.7].map((k, i) => (
              <span
                key={i}
                className="w-[2.5px] rounded-pill bg-current transition-[height] duration-75"
                style={{ height: `${Math.max(22, Math.min(100, d.level * 100 * k + 22))}%` }}
              />
            ))}
          </span>
        )}
      </button>
      <span
        role="status"
        aria-live="polite"
        className={cn(
          "ui text-[0.8125rem] text-text-2",
          !note && "sr-only",
          !showLabel && note && "glass absolute right-0 top-full z-10 mt-1.5 w-max max-w-[15rem] rounded-lg px-2.5 py-1 text-right shadow-sm",
        )}
      >
        {note}
      </span>
    </span>
  );
}
