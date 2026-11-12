"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/util";

// Minimal typing for the Web Speech API (not in TS lib yet).
type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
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

/** Dictated speech has no punctuation: start with a capital and end the phrase with a full stop. */
export function tidyPhrase(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return "";
  const cap = t[0].toUpperCase() + t.slice(1);
  return /[.!?…,;:]$/.test(cap) ? cap : cap + ".";
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again.",
  "service-not-allowed": "Dictation is turned off on this device. Record audio instead, or type.",
  "audio-capture": "No microphone found. Plug one in or check your sound settings.",
  network: "Live dictation needs an internet connection. Record audio instead: that works offline.",
  "language-not-supported": "Dictation doesn't support this language. Record audio instead.",
};

/**
 * Speech-to-text button using the browser's speech recognition.
 * onText receives finished phrases; onInterim receives the live partial text.
 */
export function MicButton({
  onText,
  onInterim,
  onListening,
  continuous = false,
  punctuate = false,
  className,
  size = "md",
  label = "Speak your answer",
}: {
  onText: (text: string) => void;
  onInterim?: (text: string) => void;
  onListening?: (on: boolean) => void;
  continuous?: boolean;
  /** Add a capital and a full stop to each phrase (for long dictation). */
  punctuate?: boolean;
  className?: string;
  size?: "md" | "lg";
  label?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SR | null>(null);
  const wantOn = useRef(false);
  const restarts = useRef(0);
  const cb = useRef({ onText, onInterim, onListening });
  useEffect(() => {
    cb.current = { onText, onInterim, onListening };
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setSupported(speechSupported());
    return () => {
      wantOn.current = false;
      try {
        recRef.current?.abort();
      } catch {
        /* already stopped */
      }
    };
  }, []);

  const setOn = (on: boolean) => {
    setListening(on);
    cb.current.onListening?.(on);
  };

  const begin = () => {
    const rec = getRecognition();
    if (!rec) return;
    // Android Chrome repeats everything said so far in every result when `continuous` is on,
    // which fills the notes with duplicates. There, listen one phrase at a time and restart.
    const android = /Android/i.test(navigator.userAgent);
    rec.lang = navigator.language || "en-US";
    rec.continuous = continuous && !android;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // Each session numbers its results from 0; remember which ones were already delivered.
    let delivered = 0;
    let heard = false;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = Math.max(e.resultIndex, 0); i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript.trim();
        if (r.isFinal) {
          if (i < delivered || !text) continue;
          delivered = i + 1;
          heard = true;
          restarts.current = 0;
          cb.current.onText(punctuate ? tidyPhrase(text) : text);
        } else interim += r[0].transcript;
      }
      cb.current.onInterim?.(interim.trim());
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return; // silence is fine: keep listening
      setError(ERRORS[e.error] ?? "Dictation stopped unexpectedly. Tap the mic to try again.");
      wantOn.current = false;
    };
    rec.onend = () => {
      cb.current.onInterim?.("");
      // Browsers end the session after a pause; keep going until the student taps stop.
      if (wantOn.current && continuous && (heard || restarts.current < 20)) {
        if (!heard) restarts.current++;
        setTimeout(() => {
          if (wantOn.current) begin();
        }, 150);
        return;
      }
      wantOn.current = false;
      setOn(false);
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setError("Couldn't start the microphone. Tap the mic to try again.");
      wantOn.current = false;
      setOn(false);
    }
  };

  const start = () => {
    setError(null);
    wantOn.current = true;
    restarts.current = 0;
    setOn(true);
    begin();
  };

  const stop = () => {
    wantOn.current = false;
    try {
      recRef.current?.stop();
    } catch {
      /* already stopped */
    }
    setOn(false);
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
          "flex shrink-0 items-center justify-center rounded-2xl border-2 transition-colors",
          dim,
          listening ? "animate-pulse border-coral bg-coral text-white" : "border-border bg-surface text-text hover:bg-surface-2",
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
