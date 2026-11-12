"use client";
// Audio → notes. Record a lecture (or yourself explaining a topic) or pick an audio file; a small
// speech model turns it into text right on this device. Nothing is uploaded or stored.
import { useEffect, useRef, useState } from "react";
import { FileAudio, Mic, Square, X } from "lucide-react";
import { Button, ProgressBar, Spinner } from "./ui";
import { transcribeAudio } from "@/lib/ai/local/engine";
import { SPEECH_RATE, toMono16k } from "@/lib/ai/local/audio";
import { WHISPER } from "@/lib/ai/local/models";
import { cn } from "@/lib/util";

const MAX_MINUTES = 90;
const MAX_FILE_MB = 300;

function clock(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function recordingSupported() {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

/** Decode any audio (or a video's sound) the browser can play into 16 kHz mono samples. */
async function decode(blob: Blob): Promise<Float32Array> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  let ctx: AudioContext;
  try {
    ctx = new Ctx({ sampleRate: SPEECH_RATE }); // decodes straight to 16 kHz: far less memory for long lectures
  } catch {
    ctx = new Ctx();
  }
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
    return toMono16k(chans, buf.sampleRate);
  } finally {
    void ctx.close().catch(() => {});
  }
}

type Phase =
  | { kind: "idle" }
  | { kind: "recording"; seconds: number }
  | { kind: "working"; label: string; fraction?: number; preview: string }
  | { kind: "error"; message: string };

export function AudioNotes({ onText, onBusy, className }: { onText: (text: string) => void; onBusy?: (busy: boolean) => void; className?: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [canRecord, setCanRecord] = useState(true);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run after mount
    setCanRecord(recordingSupported());
    return () => {
      cancelled.current = true;
      if (timer.current) clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
      abort.current?.abort();
    };
  }, []);

  useEffect(() => {
    onBusy?.(phase.kind === "recording" || phase.kind === "working");
  }, [phase.kind, onBusy]);

  const transcribe = async (blob: Blob) => {
    setPhase({ kind: "working", label: "Opening the audio…", preview: "" });
    let samples: Float32Array;
    try {
      samples = await decode(blob);
    } catch {
      setPhase({ kind: "error", message: "This browser can't open that audio file. Try an MP3, M4A or WAV file." });
      return;
    }
    const minutes = samples.length / SPEECH_RATE / 60;
    if (minutes < 0.02) {
      setPhase({ kind: "error", message: "That recording is empty. Check your microphone and try again." });
      return;
    }
    if (minutes > MAX_MINUTES) samples = samples.slice(0, MAX_MINUTES * 60 * SPEECH_RATE);
    abort.current = new AbortController();
    try {
      const text = await transcribeAudio(
        samples,
        (p) => {
          if (p.downloading !== undefined) setPhase({ kind: "working", label: `Getting the speech model (${WHISPER.sizeMB} MB, first time only)…`, fraction: p.downloading, preview: "" });
          else setPhase({ kind: "working", label: `Writing down what was said… ${Math.round((p.done / Math.max(1, p.total)) * 100)}%`, fraction: p.done / Math.max(1, p.total), preview: p.text.slice(-160) });
        },
        abort.current.signal,
      );
      if (cancelled.current) return;
      if (!text.trim()) {
        setPhase({ kind: "error", message: "No speech found in that audio. Try recording closer to the speaker." });
        return;
      }
      onText(text.trim());
      setPhase({ kind: "idle" });
    } catch (e) {
      if (cancelled.current) return;
      setPhase({ kind: "error", message: e instanceof Error ? e.message : "Couldn't turn that audio into text. Please try again." });
    }
  };

  const startRecording = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    } catch (e) {
      const name = (e as { name?: string }).name;
      setPhase({
        kind: "error",
        message:
          name === "NotAllowedError"
            ? "Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again."
            : "No microphone found. Plug one in or check your sound settings.",
      });
      return;
    }
    chunks.current = [];
    const rec = new MediaRecorder(stream.current);
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.current.push(e.data);
    };
    rec.onstop = () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      if (timer.current) clearInterval(timer.current);
      if (cancelled.current) return;
      void transcribe(new Blob(chunks.current, { type: rec.mimeType || "audio/webm" }));
    };
    recorder.current = rec;
    rec.start(1000);
    const began = Date.now();
    setPhase({ kind: "recording", seconds: 0 });
    timer.current = setInterval(() => {
      const seconds = (Date.now() - began) / 1000;
      setPhase({ kind: "recording", seconds });
      if (seconds >= MAX_MINUTES * 60) rec.stop();
    }, 500);
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setPhase({ kind: "error", message: `That file is bigger than ${MAX_FILE_MB} MB. Try a shorter recording.` });
      return;
    }
    void transcribe(file);
  };

  if (phase.kind === "recording") {
    return (
      <div className={cn("flex items-center gap-3 rounded-2xl border-2 border-coral bg-coral-soft p-3", className)} role="status">
        <span className="size-3 shrink-0 animate-pulse rounded-full bg-coral" aria-hidden />
        <span className="min-w-0 flex-1 font-extrabold">
          Recording <span className="tabular-nums">{clock(phase.seconds)}</span>
          <span className="block text-sm font-bold text-text-2">Keep this tab open. Up to {MAX_MINUTES} minutes.</span>
        </span>
        <Button variant="danger" size="sm" onClick={() => recorder.current?.stop()}>
          <Square className="size-4 fill-current" aria-hidden /> Stop
        </Button>
      </div>
    );
  }

  if (phase.kind === "working") {
    return (
      <div className={cn("rounded-2xl border-2 border-border p-3", className)} role="status" aria-live="polite">
        <div className="flex items-center gap-2 font-extrabold">
          <Spinner className="text-primary" /> <span className="min-w-0 flex-1">{phase.label}</span>
          <button
            type="button"
            aria-label="Cancel"
            className="flex size-8 items-center justify-center rounded-full text-text-2 hover:bg-surface-2"
            onClick={() => {
              abort.current?.abort();
              setPhase({ kind: "idle" });
            }}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {phase.fraction !== undefined && <ProgressBar className="mt-2" value={phase.fraction} label="Progress" />}
        {phase.preview && <p className="mt-2 line-clamp-2 text-sm font-semibold italic text-text-2">…{phase.preview}</p>}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        {canRecord && (
          <Button variant="secondary" size="sm" onClick={() => void startRecording()}>
            <Mic className="size-4" strokeWidth={2.6} aria-hidden /> Record audio
          </Button>
        )}
        <label className="btn-3d inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-border bg-surface px-4 text-sm font-black hover:bg-surface-2 [--lip:var(--border)] focus-within:border-primary">
          <FileAudio className="size-4" strokeWidth={2.6} aria-hidden /> Audio file
          <input
            type="file"
            accept="audio/*,video/mp4,video/webm,.m4a,.mp3,.wav,.ogg,.aac,.flac"
            className="sr-only"
            aria-label="Choose an audio file"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {phase.kind === "error" && (
        <p role="alert" className="mt-2 rounded-xl bg-coral-soft p-3 text-sm font-bold text-coral">
          {phase.message}
        </p>
      )}
    </div>
  );
}
