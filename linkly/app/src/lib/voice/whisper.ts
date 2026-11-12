"use client";
// Client for the Whisper worker (public/whisper-worker.js): one shared worker, loaded on first use.

type Listener = (s: WhisperState) => void;
export interface WhisperState {
  phase: "idle" | "loading" | "ready" | "failed";
  progress: number; // 0..1 while the model downloads
  error?: string;
}

let worker: Worker | null = null;
let state: WhisperState = { phase: "idle", progress: 0 };
const listeners = new Set<Listener>();
const pending = new Map<number, (r: { text: string; error?: string }) => void>();
let seq = 0;
let readyWaiters: { ok: () => void; fail: (e: Error) => void }[] = [];

function set(next: Partial<WhisperState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l(state));
}

/** Smaller model on phones and low-memory devices; the more accurate one elsewhere. */
export function whisperModel(): string {
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  return mobile || mem < 4 ? "onnx-community/whisper-tiny.en" : "onnx-community/whisper-base.en";
}

export function whisperSupported(): boolean {
  return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== "undefined";
}

export function whisperState(): WhisperState {
  return state;
}

export function onWhisper(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function boot(): Worker {
  if (worker) return worker;
  worker = new Worker("/whisper-worker.js", { type: "module" });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data as { type: string; value?: number; id?: number; text?: string; error?: string; message?: string };
    if (m.type === "progress") set({ phase: "loading", progress: m.value ?? 0 });
    else if (m.type === "ready") {
      set({ phase: "ready", progress: 1, error: undefined });
      readyWaiters.forEach((w) => w.ok());
      readyWaiters = [];
    } else if (m.type === "error") fail(m.message ?? "The speech model could not be loaded.");
    else if (m.type === "result" && m.id !== undefined) {
      pending.get(m.id)?.({ text: m.text ?? "", error: m.error });
      pending.delete(m.id);
    }
  };
  worker.onerror = () => fail("The speech model could not be loaded. Check your connection.");
  return worker;
}

function fail(message: string) {
  set({ phase: "failed", error: message });
  readyWaiters.forEach((w) => w.fail(new Error(message)));
  readyWaiters = [];
  pending.forEach((r) => r({ text: "", error: message }));
  pending.clear();
  worker?.terminate();
  worker = null;
}

/** Start downloading the model (no-op when it's already there). Resolves when it can transcribe. */
export function loadWhisper(): Promise<void> {
  if (state.phase === "ready") return Promise.resolve();
  const w = boot();
  return new Promise((ok, failP) => {
    readyWaiters.push({ ok, fail: failP });
    if (state.phase !== "loading") {
      set({ phase: "loading", progress: 0, error: undefined });
      w.postMessage({ type: "load", model: whisperModel() });
    }
  });
}

/** Whisper writes sounds as "[BLANK_AUDIO]" or "(coughs)"; those aren't words the student said. */
export function cleanTranscript(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|♪/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 16 kHz mono samples in, text out. */
export async function transcribe(audio: Float32Array): Promise<string> {
  await loadWhisper();
  const id = ++seq;
  const res = await new Promise<{ text: string; error?: string }>((resolve) => {
    pending.set(id, resolve);
    boot().postMessage({ type: "transcribe", id, model: whisperModel(), audio }, [audio.buffer]);
  });
  if (res.error) throw new Error(res.error);
  return cleanTranscript(res.text);
}
