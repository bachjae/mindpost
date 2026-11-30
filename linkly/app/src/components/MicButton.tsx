"use client";
import { Mic, Square } from "lucide-react";
import { useDictation, type DictationMode } from "@/lib/voice/useDictation";
import { cn } from "@/lib/util";
import { Spinner } from "./ui";

export { dictationSupported as speechSupported } from "@/lib/voice/useDictation";

/**
 * Dictation button. Speech is turned into text on this device (a voice detector plus Moonshine or Whisper); nothing is uploaded.
 * onText receives finished text at each pause; onInterim receives live partial text where the engine has it.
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
  const note = d.error ?? (downloading ? `Getting the speech model, ${Math.round((d.loading ?? 0) * 100)}% (first time only)` : busy || (listening && d.writing) ? "Writing it down…" : listening ? "Listening. Tap to stop" : null);
  return (
    <span className={cn("relative inline-flex shrink-0 items-center gap-2", className)}>
      <button
        type="button"
        onClick={d.toggle}
        aria-pressed={listening}
        aria-label={listening ? "Stop dictating" : label}
        title={listening ? "Stop" : label}
        className={cn(
          "ui inline-flex shrink-0 items-center justify-center gap-2 rounded-pill transition-colors active:scale-[0.97]",
          size === "lg" ? "h-12 min-w-12 px-3.5" : "h-10 min-w-11 px-3",
          listening ? "border border-ink bg-ink text-on-primary" : "border border-border bg-surface text-text hover:bg-surface-2",
        )}
      >
        {busy ? <Spinner /> : listening ? <Square className="size-3.5 fill-current" aria-hidden /> : <Mic className="size-5" strokeWidth={1.75} aria-hidden />}
        {showLabel && <span className="pr-1 text-[0.875rem] font-medium">{listening ? "Stop" : busy ? "Writing" : label}</span>}
        {listening && (
          <span aria-hidden className="flex h-4 items-end gap-px">
            {[0.5, 1, 0.7].map((k, i) => (
              <span key={i} className="w-[2px] bg-current" style={{ height: `${Math.max(15, Math.min(100, d.level * 100 * k + 15))}%` }} />
            ))}
          </span>
        )}
      </button>
      <span role="status" aria-live="polite" className={cn("ui text-[0.75rem] text-text-2", !note && "sr-only", !showLabel && note && "absolute right-0 top-full z-10 mt-1 w-max max-w-[14rem] rounded-md bg-bg px-1.5 py-0.5 text-right")}>
        {note}
      </span>
    </span>
  );
}
