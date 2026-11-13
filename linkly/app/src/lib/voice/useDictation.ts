"use client";
// Dictation: speak, get text. On this device by default: a voice detector (Silero VAD) finds where each
// sentence starts and ends, a speech model (Moonshine or Whisper) writes it down, and the words are tidied and
// matched to the student's own notes. The browser's own recogniser is the fallback.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLinkly } from "../store/StoreProvider";
import { buildVocab, polish } from "./clean";
import { resolveModel } from "./models";
import { loadSpeech, onSpeech, speechState, speechSupported, transcribe } from "./speech";

// Pinned to the installed packages: the voice detector's code and its WebAssembly must match.
const VAD_ASSETS = "https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.31/dist/";
const ORT_WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";

export type DictationStatus = "idle" | "listening" | "transcribing";
/** "continuous": keeps listening, text arrives at each pause, stop by hand. "auto": one utterance, stops at the first pause. */
export type DictationMode = "continuous" | "auto";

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

function browserRecognition(): SR | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function browserSpeechSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function dictationSupported() {
  return speechSupported() || browserSpeechSupported();
}

export interface Dictation {
  supported: boolean;
  status: DictationStatus;
  /** Which engine is doing the work right now. */
  engine: "whisper" | "browser" | null;
  /** A finished sentence is being written down (listening may continue meanwhile). */
  writing: boolean;
  /** 0..1 while the speech model downloads (first use only); null otherwise. */
  loading: number | null;
  /** 0..1 microphone level while listening. */
  level: number;
  error: string | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
}

export function useDictation({
  onText,
  onInterim,
  onEnd,
  mode = "continuous",
}: {
  onText: (text: string) => void;
  onInterim?: (text: string) => void;
  /** Listening has stopped and every word has been delivered. */
  onEnd?: () => void;
  mode?: DictationMode;
}): Dictation {
  const { profile, notebooks } = useLinkly();
  // The student's own terms: idea names and long words from their notes, so they're spelled right.
  const vocab = useMemo(
    () =>
      buildVocab(
        notebooks.flatMap((n) => [n.title, ...n.maps.flatMap((m) => [m.title, ...m.concepts.map((c) => c.label)])]),
        notebooks.map((n) => n.notes).join("\n").slice(0, 200_000),
      ),
    [notebooks],
  );
  const vocabRef = useRef(vocab);
  useEffect(() => {
    vocabRef.current = vocab;
  });
  const [writing, setWriting] = useState(false);
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<DictationStatus>("idle");
  const [engine, setEngine] = useState<"whisper" | "browser" | null>(null);
  const [loading, setLoading] = useState<number | null>(null);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const cb = useRef({ onText, onInterim, onEnd });
  useEffect(() => {
    cb.current = { onText, onInterim, onEnd };
  });
  const run = useRef<{ stop: () => void } | null>(null);
  const whisperBroken = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setSupported(dictationSupported());
    const off = onSpeech((s) => setLoading(s.phase === "loading" ? s.progress : null));
    return () => {
      off();
      run.current?.stop();
    };
  }, []);

  const startBrowser = useCallback(() => {
    const rec = browserRecognition();
    if (!rec) return setError("Dictation isn't available in this browser.");
    let want = true;
    rec.lang = navigator.language || "en-US";
    rec.continuous = mode === "continuous";
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) cb.current.onText(r[0].transcript.trim());
        else interim += r[0].transcript;
      }
      cb.current.onInterim?.(interim);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        want = false;
        setError("The microphone is blocked. Allow it in your browser's site settings.");
      }
    };
    rec.onend = () => {
      // The browser stops after a pause; keep going until the student stops it.
      if (want && mode === "continuous") {
        try {
          rec.start();
          return;
        } catch {
          /* fall through and stop */
        }
      }
      run.current = null;
      setStatus("idle");
      cb.current.onInterim?.("");
      cb.current.onEnd?.();
    };
    run.current = {
      stop: () => {
        want = false;
        rec.stop();
      },
    };
    setEngine("browser");
    setStatus("listening");
    try {
      rec.start();
    } catch {
      run.current = null;
      setStatus("idle");
    }
  }, [mode]);

  const startWhisper = useCallback(async () => {
    setEngine("whisper");
    setStatus("listening");
    const model = await resolveModel(profile.speechModel);
    // Fetch the model while the student is already talking.
    if (speechState().phase !== "ready") {
      loadSpeech(model).catch(() => {
        whisperBroken.current = true;
      });
    }

    let stopped = false;
    let queued = 0;
    let jobs = Promise.resolve();
    let vad: { pause: () => Promise<void>; destroy: () => Promise<void> } | null = null;

    const finishIfDone = () => {
      if (!stopped || queued > 0) return;
      setWriting(false);
      setStatus("idle");
      cb.current.onInterim?.("");
      cb.current.onEnd?.();
    };

    const write = (audio: Float32Array) => {
      queued++;
      setWriting(true);
      cb.current.onInterim?.("…");
      jobs = jobs
        .then(async () => {
          const text = polish(await transcribe(audio, model), vocabRef.current);
          if (text) cb.current.onText(text);
        })
        .catch((e) => {
          const broken = speechState().phase === "failed";
          if (broken) whisperBroken.current = true;
          setError(broken ? "The speech model couldn't be downloaded. Check your connection and try again." : e instanceof Error ? e.message : "Couldn't transcribe that.");
        })
        .finally(() => {
          queued--;
          if (!queued) {
            setWriting(false);
            cb.current.onInterim?.("");
          }
          finishIfDone();
        });
    };

    const stop = () => {
      if (stopped) return;
      stopped = true;
      setLevel(0);
      run.current = null;
      const v = vad;
      // Pausing hands over whatever was being said, then the detector is released.
      void (v ? v.pause().then(() => v.destroy()) : Promise.resolve()).finally(() => {
        if (queued) setStatus("transcribing");
        finishIfDone();
      });
    };
    run.current = { stop };

    try {
      const { MicVAD } = await import("@ricky0123/vad-web");
      if (stopped) return;
      vad = await MicVAD.new({
        model: "v5",
        baseAssetPath: VAD_ASSETS,
        onnxWASMBasePath: ORT_WASM,
        // A breath between words isn't the end of a sentence; a real pause is.
        positiveSpeechThreshold: 0.5,
        negativeSpeechThreshold: 0.35,
        redemptionMs: mode === "auto" ? 1400 : 1000,
        preSpeechPadMs: 400,
        minSpeechMs: 300,
        submitUserSpeechOnPause: true,
        getStream: () => navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }),
        onFrameProcessed: (_p, frame) => {
          let sum = 0;
          for (const v of frame) sum += v * v;
          setLevel(Math.min(1, Math.sqrt(sum / frame.length) * 12));
        },
        onSpeechEnd: (audio) => {
          write(audio);
          if (mode === "auto") stop();
        },
      });
      if (stopped) {
        await vad.destroy();
        return;
      }
    } catch (e) {
      run.current = null;
      stopped = true;
      setStatus("idle");
      const name = (e as { name?: string })?.name;
      if (name === "NotAllowedError" || name === "SecurityError") setError("The microphone is blocked. Allow it in your browser's site settings.");
      else if (browserSpeechSupported()) {
        whisperBroken.current = true;
        setError("Couldn't start on-device dictation, so the browser's own is being used.");
      } else setError("Couldn't start the microphone. Check your connection and try again.");
    }
  }, [mode, profile.speechModel]);

  const start = useCallback(() => {
    if (run.current) return;
    setError(null);
    const preferWhisper = (profile.dictation ?? "whisper") === "whisper";
    if (speechSupported() && (preferWhisper || !browserSpeechSupported()) && !(whisperBroken.current && browserSpeechSupported())) void startWhisper();
    else startBrowser();
  }, [profile.dictation, startBrowser, startWhisper]);

  const stop = useCallback(() => run.current?.stop(), []);
  const toggle = useCallback(() => (run.current ? run.current.stop() : start()), [start]);

  return { supported, status, engine, writing, loading: status !== "idle" || loading !== null ? loading : null, level, error, start, stop, toggle };
}
