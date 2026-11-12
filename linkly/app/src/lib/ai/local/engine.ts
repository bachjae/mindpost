"use client";
// Page-side manager for the on-device AI: checks the device, downloads the model once, keeps it
// loaded, and queues questions for the worker. State is exposed through useLocalAi().
import { useSyncExternalStore } from "react";
import { LOCAL_MODELS, WHISPER, localModel, type LocalModel } from "./models";
import type { WorkerEvent, WorkerRequest } from "./protocol";

/** Largest single block of the model (bytes). The GPU must allow buffers this big. */
const MIN_GPU_BUFFER = 1_174_405_120;

const CHOICE_KEY = "linkly:local-ai"; // which model the student turned on (it is in the browser cache)

export type LocalStatus =
  | "off" // not set up
  | "downloading" // first download
  | "loading" // in the cache, being loaded into memory
  | "ready"
  | "error";

export interface LocalAiState {
  /** null until the device has been checked. */
  supported: boolean | null;
  /** Why it can't run here, in plain words. */
  unsupportedReason?: string;
  /** GPU can do 16-bit maths (smaller downloads). */
  f16: boolean;
  status: LocalStatus;
  modelKey: string | null;
  /** 0..1 while downloading or loading. */
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  error?: string;
  /** Something is being generated right now. */
  busy: boolean;
}

let state: LocalAiState = { supported: null, f16: false, status: "off", modelKey: null, progress: 0, loadedBytes: 0, totalBytes: 0, busy: false };
const listeners = new Set<() => void>();
function set(patch: Partial<LocalAiState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function localAiState(): LocalAiState {
  return state;
}
const SERVER_STATE = state;
export function useLocalAi(): LocalAiState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => SERVER_STATE,
  );
}

function savedChoice(): string | null {
  try {
    return localStorage.getItem(CHOICE_KEY);
  } catch {
    return null;
  }
}

/** True when the student has set up on-device AI (so AI calls should stay on this device). */
export function localAiEnabled(): boolean {
  return typeof window !== "undefined" && !!localModel(savedChoice());
}

// ---- worker plumbing ----
let worker: Worker | null = null;
let nextRid = 1;
interface Pending {
  resolve: (v: string | boolean) => void;
  reject: (e: Error) => void;
  onTokens?: (n: number) => void;
  onSpeech?: (p: { done: number; total: number; text: string; downloading?: number }) => void;
}
const pending = new Map<number, Pending>();
let loadWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];

function friendly(message: string): string {
  if (/quota|storage|space/i.test(message)) return "This device ran out of storage for the AI model. Free up some space and try again.";
  if (/out of memory|oom|allocation|device lost|device is lost/i.test(message)) return "This device ran out of memory running the AI. Close other tabs, or try the Lite model.";
  if (/ERROR_CODE|OrtRun|create a session|WebGPU|validation/i.test(message)) return "The AI model couldn't run on this device's graphics chip. Try a different browser or device, or turn the on-device AI off in Settings.";
  if (/fetch|network|load failed/i.test(message)) return "The download was interrupted. Check your connection and try again: it picks up where it stopped.";
  return message;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (ev: MessageEvent<WorkerEvent>) => {
    const e = ev.data;
    switch (e.type) {
      case "load-progress":
        set({ progress: e.total ? e.loaded / e.total : 0, loadedBytes: e.loaded, totalBytes: e.total });
        break;
      case "load-done":
        for (const w of loadWaiters) w.resolve();
        loadWaiters = [];
        break;
      case "load-error":
        for (const w of loadWaiters) w.reject(new Error(friendly(e.message)));
        loadWaiters = [];
        break;
      case "tokens":
        pending.get(e.rid)?.onTokens?.(e.count);
        break;
      case "speech-progress":
        pending.get(e.rid)?.onSpeech?.(e);
        break;
      case "result":
        pending.get(e.rid)?.resolve(e.text);
        pending.delete(e.rid);
        break;
      case "flag":
        pending.get(e.rid)?.resolve(e.value);
        pending.delete(e.rid);
        break;
      case "error":
        pending.get(e.rid)?.reject(new Error(friendly(e.message)));
        pending.delete(e.rid);
        break;
    }
  };
  worker.onerror = (e) => {
    const err = new Error(friendly(e.message || "The AI stopped unexpectedly."));
    for (const p of pending.values()) p.reject(err);
    pending.clear();
    for (const w of loadWaiters) w.reject(err);
    loadWaiters = [];
    worker?.terminate();
    worker = null;
    if (state.status !== "off") set({ status: "error", error: err.message, busy: false });
  };
  return worker;
}

function post(req: WorkerRequest, transfer: Transferable[] = []) {
  getWorker().postMessage(req, transfer);
}

function call<T extends string | boolean>(make: (rid: number) => WorkerRequest, extra: Partial<Pending> = {}, transfer: Transferable[] = []): { rid: number; promise: Promise<T> } {
  const rid = nextRid++;
  const promise = new Promise<T>((resolve, reject) => {
    pending.set(rid, { resolve: resolve as Pending["resolve"], reject, ...extra });
  });
  post(make(rid), transfer);
  return { rid, promise };
}

// ---- device check ----
let checking: Promise<void> | null = null;

/** Find out whether this device can run the model (needs WebGPU). Safe to call often. */
export function checkDevice(): Promise<void> {
  if (state.supported !== null) return Promise.resolve();
  if (checking) return checking;
  checking = (async () => {
    type Gpu = { requestAdapter: () => Promise<{ features: { has: (f: string) => boolean }; limits?: { maxBufferSize?: number } } | null> };
    const gpu = (navigator as unknown as { gpu?: Gpu }).gpu;
    let adapter: Awaited<ReturnType<Gpu["requestAdapter"]>> = null;
    try {
      adapter = gpu ? await gpu.requestAdapter() : null;
    } catch {
      adapter = null;
    }
    if (!adapter) {
      set({
        supported: false,
        unsupportedReason: "This browser can't run AI on the device yet. Use a recent Chrome, Edge or Safari on a laptop or a newer phone.",
      });
    } else if ((adapter.limits?.maxBufferSize ?? Infinity) < MIN_GPU_BUFFER) {
      // Found by running it: the model's word table is one 1.1 GB block, and a GPU that caps buffers
      // below that fails on the first question. Better to say so up front than after a 3 GB download.
      set({
        supported: false,
        unsupportedReason: "This device's graphics chip is too small for the AI model. It works on most laptops and desktops from the last few years, and on newer phones.",
      });
    } else {
      set({ supported: true, f16: adapter.features.has("shader-f16") });
    }
    // Pick up a model set up in an earlier visit.
    const saved = localModel(savedChoice());
    if (saved && state.supported && state.status === "off") set({ modelKey: saved.key });
  })();
  return checking;
}

export function dtypeFor(m: LocalModel): Record<string, string> | null {
  return state.f16 ? m.dtype : m.dtypeNoF16;
}

/** Where each part of the model runs. (The CPU build can't run the 4-bit word table, so it all goes on the GPU.) */
export function deviceFor(): Record<string, string> {
  return { embed_tokens: "webgpu", decoder_model_merged: "webgpu", audio_encoder: "webgpu", vision_encoder: "webgpu" };
}

/** How big the download is on this device. */
export function downloadGB(m: LocalModel): number {
  return state.f16 ? m.sizeGB : (m.sizeNoF16GB ?? m.sizeGB);
}

/** Models this device can run, best first. */
export function availableModels(): LocalModel[] {
  return LOCAL_MODELS.filter((m) => dtypeFor(m));
}

/** The model to suggest: the Lite one on phones and low-memory devices. */
export function recommendedModel(): LocalModel | undefined {
  const list = availableModels();
  if (typeof navigator === "undefined") return list[0];
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8;
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const lite = list.find((m) => m.key.endsWith("lite"));
  return (phone || mem < 8) && lite ? lite : list[0];
}

/** Free space the browser will give this site, in GB (undefined when it won't say). */
export async function freeSpaceGB(): Promise<number | undefined> {
  try {
    const est = await navigator.storage?.estimate?.();
    if (!est?.quota) return undefined;
    return (est.quota - (est.usage ?? 0)) / 1e9;
  } catch {
    return undefined;
  }
}

let starting: Promise<void> | null = null;

/**
 * Download (first time) and load the model. Resolves when Lin is ready to answer.
 * Downloads resume: files already fetched are kept by the browser.
 */
export function startLocalAi(key?: string): Promise<void> {
  if (state.status === "ready" && (!key || key === state.modelKey)) return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    await checkDevice();
    if (!state.supported) throw new Error(state.unsupportedReason ?? "On-device AI isn't supported here.");
    const model = localModel(key ?? state.modelKey ?? savedChoice()) ?? recommendedModel();
    const dtype = model && dtypeFor(model);
    if (!model || !dtype) throw new Error("This device's graphics chip can't run the model. Try a different browser or device.");
    const cached = await call<boolean>((rid) => ({ type: "cached", rid, repo: model.repo, dtype, device: deviceFor() })).promise.catch(() => false);
    set({ status: cached ? "loading" : "downloading", modelKey: model.key, progress: 0, loadedBytes: 0, totalBytes: 0, error: undefined });
    // Ask the browser not to evict a multi-gigabyte download when space gets tight.
    void navigator.storage?.persist?.().catch(() => false);
    await new Promise<void>((resolve, reject) => {
      loadWaiters.push({ resolve, reject });
      post({ type: "load", repo: model.repo, dtype, device: deviceFor() });
    });
    try {
      localStorage.setItem(CHOICE_KEY, model.key);
    } catch {
      /* private mode: works for this visit */
    }
    set({ status: "ready", progress: 1 });
  })().catch((e: unknown) => {
    set({ status: "error", error: e instanceof Error ? e.message : "Couldn't start the AI." });
    throw e;
  });
  const p = starting;
  void p.finally(() => {
    starting = null;
  }).catch(() => {});
  return p;
}

/** Remove the downloaded model and go back to the server (or demo) AI. */
export async function removeLocalAi(): Promise<void> {
  const model = localModel(state.modelKey ?? savedChoice());
  try {
    localStorage.removeItem(CHOICE_KEY);
  } catch {
    /* ignore */
  }
  if (model) {
    const dtype = dtypeFor(model) ?? model.dtype;
    await call<boolean>((rid) => ({ type: "remove", rid, repo: model.repo, dtype, device: deviceFor() })).promise.catch(() => false);
  }
  set({ status: "off", modelKey: null, progress: 0, loadedBytes: 0, totalBytes: 0, error: undefined });
}

// One question at a time: the GPU can't run two at once.
let queue: Promise<unknown> = Promise.resolve();

export interface GenerateOptions {
  maxTokens: number;
  temperature: number;
  image?: Blob;
  onTokens?: (n: number) => void;
  signal?: AbortSignal;
}

export function generateLocal(system: string, user: string, opts: GenerateOptions): Promise<string> {
  const run = async () => {
    await startLocalAi();
    if (opts.signal?.aborted) throw new DOMException("Stopped", "AbortError");
    set({ busy: true });
    const { rid, promise } = call<string>(
      (r) => ({ type: "generate", rid: r, system, user, image: opts.image, maxTokens: opts.maxTokens, temperature: opts.temperature }),
      { onTokens: opts.onTokens },
    );
    const onAbort = () => post({ type: "abort", rid });
    opts.signal?.addEventListener("abort", onAbort);
    try {
      return await promise;
    } finally {
      opts.signal?.removeEventListener("abort", onAbort);
      set({ busy: false });
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}

export interface SpeechProgress {
  /** 0..1 while the speech model downloads (first use only). */
  downloading?: number;
  done: number;
  total: number;
  text: string;
}

/** Recorded or uploaded audio (16 kHz mono) → text. Works on any device; no GPU needed. */
export function transcribeAudio(audio: Float32Array, onProgress?: (p: SpeechProgress) => void, signal?: AbortSignal): Promise<string> {
  const run = async () => {
    const language = typeof navigator !== "undefined" ? navigator.language.slice(0, 2).toLowerCase() : undefined;
    const { rid, promise } = call<string>((r) => ({ type: "speech", rid: r, audio, repo: WHISPER.repo, language }), { onSpeech: onProgress }, [audio.buffer]);
    const onAbort = () => post({ type: "abort", rid });
    signal?.addEventListener("abort", onAbort);
    try {
      return await promise;
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}
