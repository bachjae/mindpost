"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/util";

// Minimal typing for the Web Speech API (not in TS lib yet).
type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): SR | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function speechSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * Speech-to-text button using the browser's speech recognition.
 * onText receives final text chunks; onInterim receives the live partial text.
 */
export function MicButton({
  onText,
  onInterim,
  continuous = false,
  className,
  size = "md",
  label = "Speak your answer",
}: {
  onText: (text: string) => void;
  onInterim?: (text: string) => void;
  continuous?: boolean;
  className?: string;
  size?: "md" | "lg";
  label?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SR | null>(null);
  const wantOn = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setSupported(speechSupported());
    return () => {
      wantOn.current = false;
      recRef.current?.stop();
    };
  }, []);

  const start = () => {
    const rec = getRecognition();
    if (!rec) return;
    rec.lang = navigator.language || "en-US";
    rec.continuous = continuous;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) onText(r[0].transcript.trim());
        else interim += r[0].transcript;
      }
      onInterim?.(interim);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone access was blocked. Allow it in your browser settings.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError("Couldn't hear that. Try again.");
      wantOn.current = false;
    };
    rec.onend = () => {
      onInterim?.("");
      if (wantOn.current && continuous) {
        try {
          rec.start();
          return;
        } catch {
          /* fall through */
        }
      }
      setListening(false);
    };
    setError(null);
    recRef.current = rec;
    wantOn.current = true;
    rec.start();
    setListening(true);
  };

  const stop = () => {
    wantOn.current = false;
    recRef.current?.stop();
    setListening(false);
  };

  if (!supported) return null;
  const dim = size === "lg" ? "size-16" : "size-11";
  return (
    <span className="relative inline-flex flex-col items-center">
      <button
        type="button"
        onClick={listening ? stop : start}
        aria-pressed={listening}
        aria-label={listening ? "Stop recording" : label}
        title={listening ? "Stop recording" : label}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          dim,
          listening ? "animate-pulse border-coral bg-coral text-white" : "border-border bg-surface text-text-2 hover:bg-surface-2",
          className,
        )}
      >
        {listening ? <MicOff className={size === "lg" ? "size-7" : "size-5"} /> : <Mic className={size === "lg" ? "size-7" : "size-5"} />}
      </button>
      {error && (
        <span role="alert" className="absolute top-full mt-1 w-56 rounded-lg bg-coral-soft p-2 text-xs font-semibold text-coral">
          {error}
        </span>
      )}
    </span>
  );
}
