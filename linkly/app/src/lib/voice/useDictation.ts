"use client";
// Dictation: speak, get text. Whisper on this device by default; the browser's own recogniser as a fallback.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLinkly } from "../store/StoreProvider";
import { loadWhisper, onWhisper, transcribe, whisperState, whisperSupported } from "./whisper";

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
  return whisperSupported() || browserSpeechSupported();
}

const LOUD = 0.012; // RMS above this counts as speech
const MAX_SEGMENT_MS = 25_000;

async function decode16k(blob: Blob): Promise<Float32Array> {
  const data = await blob.arrayBuffer();
  const Offline = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const buf = await new Offline(1, 16000, 16000).decodeAudioData(data);
  if (buf.sampleRate === 16000) return new Float32Array(buf.getChannelData(0));
  // Older Safari decodes at the file's own rate: resample.
  const off = new Offline(1, Math.ceil(buf.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = buf;
  src.connect(off.destination);
  src.start();
  return new Float32Array((await off.startRendering()).getChannelData(0));
}

export interface Dictation {
  supported: boolean;
  status: DictationStatus;
  /** Which engine is doing the work right now. */
  engine: "whisper" | "browser" | null;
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
  const { profile } = useLinkly();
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
    const off = onWhisper((s) => setLoading(s.phase === "loading" ? s.progress : null));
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
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch {
      setError("The microphone is blocked. Allow it in your browser's site settings.");
      return;
    }
    // Fetch the model while the student is already talking.
    if (whisperState().phase !== "ready") {
      loadWhisper().catch(() => {
        whisperBroken.current = true;
      });
    }
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);

    let stopped = false;
    let spoke = false;
    let lastLoud = 0;
    let segStart = performance.now();
    let jobs = Promise.resolve();
    let queued = 0;
    const pauseMs = mode === "auto" ? 1500 : 1000;

    const finishIfDone = () => {
      if (!stopped || queued > 0) return;
      setStatus("idle");
      cb.current.onEnd?.();
    };

    const record = () => {
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        if (!segSpoke || !chunks.length) return finishIfDone();
        const blob = new Blob(chunks, { type: rec.mimeType });
        queued++;
        if (stopped) setStatus("transcribing");
        jobs = jobs
          .then(async () => {
            const text = await transcribe(await decode16k(blob));
            if (text) cb.current.onText(text);
          })
          .catch((e) => {
            const broken = whisperState().phase === "failed";
            if (broken) whisperBroken.current = true;
            setError(broken ? "The speech model couldn't be downloaded. Check your connection and try again." : e instanceof Error ? e.message : "Couldn't transcribe that.");
          })
          .finally(() => {
            queued--;
            finishIfDone();
          });
      };
      let segSpoke = false;
      rec.start();
      return {
        cut: () => {
          segSpoke = spoke;
          rec.stop();
        },
      };
    };

    let seg = record();
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += v * v;
      const rms = Math.sqrt(sum / samples.length);
      setLevel(Math.min(1, rms * 12));
      const now = performance.now();
      if (rms > LOUD) {
        spoke = true;
        lastLoud = now;
      }
      const paused = spoke && now - lastLoud > pauseMs;
      const tooLong = now - segStart > MAX_SEGMENT_MS;
      if (paused && mode === "auto") return stop();
      if (paused || tooLong) {
        seg.cut();
        spoke = false;
        segStart = now;
        seg = record();
      }
    }, 100);

    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      setLevel(0);
      run.current = null;
      seg.cut();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    };
    run.current = { stop };
    setEngine("whisper");
    setStatus("listening");
  }, [mode]);

  const start = useCallback(() => {
    if (run.current) return;
    setError(null);
    const preferWhisper = (profile.dictation ?? "whisper") === "whisper";
    if (whisperSupported() && (preferWhisper || !browserSpeechSupported()) && !(whisperBroken.current && browserSpeechSupported())) void startWhisper();
    else startBrowser();
  }, [profile.dictation, startBrowser, startWhisper]);

  const stop = useCallback(() => run.current?.stop(), []);
  const toggle = useCallback(() => (run.current ? run.current.stop() : start()), [start]);

  return { supported, status, engine, loading: status !== "idle" || loading !== null ? loading : null, level, error, start, stop, toggle };
}
