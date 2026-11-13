"use client";
// Client for the speech worker (public/speech-worker.js): one shared worker, loaded on first use.
import { stripSounds } from "./clean";
import type { SpeechModel } from "./models";

type Listener = (s: SpeechState) => void;
export interface SpeechState {
  phase: "idle" | "loading" | "ready" | "failed";
  progress: number; // 0..1 while the model downloads
  /** The model loaded (or loading). */
  model?: SpeechModel;
  error?: string;
}

let worker: Worker | null = null;
let state: SpeechState = { phase: "idle", progress: 0 };
const listeners = new Set<Listener>();
const pending = new Map<number, (r: { text: string; error?: string }) => void>();
let seq = 0;
let readyWaiters: { ok: () => void; fail: (e: Error) => void }[] = [];

function set(next: Partial<SpeechState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l(state));
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== "undefined";
}

export function speechState(): SpeechState {
  return state;
}

export function onSpeech(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function boot(): Worker {
  if (worker) return worker;
  worker = new Worker("/speech-worker.js", { type: "module" });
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

const same = (a?: SpeechModel, b?: SpeechModel) => !!a && !!b && a.repo === b.repo && a.device === b.device && JSON.stringify(a.dtype) === JSON.stringify(b.dtype);

/** Start downloading a model (no-op when it's already there). Resolves when it can transcribe. */
export function loadSpeech(model: SpeechModel): Promise<void> {
  if (state.phase === "ready" && same(state.model, model)) return Promise.resolve();
  const w = boot();
  return new Promise((ok, failP) => {
    readyWaiters.push({ ok, fail: failP });
    if (state.phase !== "loading" || !same(state.model, model)) {
      set({ phase: "loading", progress: 0, error: undefined, model });
      w.postMessage({ type: "load", model });
    }
  });
}

/** 16 kHz mono samples in, raw text out. */
export async function transcribe(audio: Float32Array, model: SpeechModel): Promise<string> {
  await loadSpeech(model);
  const id = ++seq;
  const res = await new Promise<{ text: string; error?: string }>((resolve) => {
    pending.set(id, resolve);
    boot().postMessage({ type: "transcribe", id, model, audio }, [audio.buffer]);
  });
  if (res.error) throw new Error(res.error);
  return stripSounds(res.text);
}
