"use client";
// Page-side manager for the on-device AI: checks the device, downloads the model once, keeps it
// loaded, and queues questions for the worker. State is exposed through useLocalAi().
import { useSyncExternalStore } from "react";
import { LOCAL_MODELS, localModel, type LocalModel } from "./models";
import type { Dtype, WorkerEvent, WorkerRequest } from "./protocol";

const CHOICE_KEY = "linkly:local-ai"; // which model the student turned on (its files are in the browser cache)

export type LocalStatus = "off" | "downloading" | "loading" | "ready" | "error";

export interface LocalAiState {
  /** null until the device has been checked. */
  supported: boolean | null;
  /** Why it can't run here, in plain words. */
  unsupportedReason?: string;
  /** GPU can do 16-bit maths (smaller downloads). */
  f16: boolean;
  /** Largest block of memory the GPU allows (bytes). */
  maxBuffer: number;
  status: LocalStatus;
  modelKey: string | null;
  /** 0..1 while downloading or loading. */
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  error?: string;
  /** Something is being generated right now. */
  busy: boolean;
  /** The browser didn't keep the download, so it will be downloaded again next time. */
  notKept?: boolean;
}

let state: LocalAiState = { supported: null, f16: false, maxBuffer: 0, status: "off", modelKey: null, progress: 0, loadedBytes: 0, totalBytes: 0, busy: false };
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

/** True when the student has set up on-device AI (so AI calls stay on this device). */
export function localAiEnabled(): boolean {
  return typeof window !== "undefined" && !!localModel(savedChoice());
}

// ---- worker plumbing ----
let worker: Worker | null = null;
let nextRid = 1;
const pending = new Map<number, { resolve: (v: string | boolean) => void; reject: (e: Error) => void }>();
let loadWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];

function friendly(message: string): string {
  // The raw error, for anyone debugging a report (the student sees the plain version below).
  console.warn("[on-device AI]", message);
  if (/quota|storage|space/i.test(message)) return "This device ran out of storage for the AI model. Free up some space and try again.";
  // A single model file too big for the browser to hold (it can't be fixed on this device by trying again).
  if (/exceeds the supported range|array buffer allocation|Invalid typed array length/i.test(message)) return "This model's files are too big for this browser. Pick a smaller model (Qwen 3 · Tiny).";
  if (/out of memory|oom|allocation|bad_alloc|device lost|device is lost/i.test(message)) return "This device ran out of memory running the AI. Close other tabs, or pick a smaller model in Settings.";
  if (/ERROR_CODE|OrtRun|create a session|WebGPU|validation|buffer/i.test(message)) return "The AI model couldn't run on this device's graphics chip. Try a smaller model, a different browser, or turn on-device AI off in Settings.";
  if (/fetch|network|load failed/i.test(message)) return "The download was interrupted. Check your connection and try again: it picks up where it stopped.";
  return message;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker("/ai-worker.js", { type: "module" });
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
      case "result":
      case "flag":
        pending.get(e.rid)?.resolve(e.type === "result" ? e.text : e.value);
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

function post(req: WorkerRequest) {
  getWorker().postMessage(req);
}

function call<T extends string | boolean>(make: (rid: number) => WorkerRequest): { rid: number; promise: Promise<T> } {
  const rid = nextRid++;
  const promise = new Promise<T>((resolve, reject) => {
    pending.set(rid, { resolve: resolve as (v: string | boolean) => void, reject });
  });
  post(make(rid));
  return { rid, promise };
}

// ---- device check ----
let checking: Promise<void> | null = null;

/** Find out whether this device can run the models (needs WebGPU). Safe to call often. */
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
      set({ supported: false, unsupportedReason: "This browser can't run AI on the device yet. Use a recent Chrome or Edge (or Safari 26+) on a laptop or a newer phone." });
    } else {
      set({ supported: true, f16: adapter.features.has("shader-f16"), maxBuffer: adapter.limits?.maxBufferSize ?? Infinity });
    }
    const saved = localModel(savedChoice());
    if (saved && state.supported && state.status === "off") set({ modelKey: saved.key });
  })();
  return checking;
}

export function dtypeFor(m: LocalModel): Dtype | null {
  return state.f16 ? m.dtype : m.dtypeNoF16;
}

/** How big the download is on this device. */
export function downloadGB(m: LocalModel): number {
  return state.f16 ? m.sizeGB : (m.sizeNoF16GB ?? m.sizeGB);
}

/** Gemma's word table is one ~1.1 GB block; graphics chips that cap blocks below that can't run it. */
const GEMMA_MIN_BUFFER = 1_174_405_120;

/** Models this device can run, best first. */
export function availableModels(): LocalModel[] {
  return LOCAL_MODELS.filter((m) => dtypeFor(m) && (m.family !== "gemma4" || state.maxBuffer >= GEMMA_MIN_BUFFER));
}

/** The model to suggest: Qwen on phones and low-memory devices, Gemma elsewhere. */
export function recommendedModel(): LocalModel | undefined {
  const list = availableModels();
  if (typeof navigator === "undefined") return list[0];
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8;
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const small = list.find((m) => m.family === "qwen3");
  return (phone || mem < 8) && small ? small : list[0];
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

/** Download (first time) and load the model. Downloads resume: files already fetched are kept. */
export function startLocalAi(key?: string): Promise<void> {
  if (state.status === "ready" && (!key || key === state.modelKey)) return Promise.resolve();
  if (starting) return starting;
  starting = (async () => {
    await checkDevice();
    if (!state.supported) throw new Error(state.unsupportedReason ?? "On-device AI isn't supported here.");
    // A model saved earlier that this device can't run (e.g. a build no longer offered here) gives way to the suggested one.
    const asked = localModel(key ?? state.modelKey ?? savedChoice());
    const model = asked && (key || dtypeFor(asked)) ? asked : recommendedModel();
    const dtype = model && dtypeFor(model);
    if (!model || !dtype) throw new Error("This device's graphics chip can't run that model. Try another one.");
    const cached = await call<boolean>((rid) => ({ type: "cached", rid, repo: model.repo, family: model.family, dtype })).promise.catch(() => false);
    set({ status: cached ? "loading" : "downloading", modelKey: model.key, progress: 0, loadedBytes: 0, totalBytes: 0, error: undefined });
    // Ask the browser not to evict a multi-gigabyte download when space gets tight.
    void navigator.storage?.persist?.().catch(() => false);
    await new Promise<void>((resolve, reject) => {
      loadWaiters.push({ resolve, reject });
      post({ type: "load", repo: model.repo, family: model.family, dtype });
    });
    try {
      localStorage.setItem(CHOICE_KEY, model.key);
    } catch {
      /* private mode: works for this visit */
    }
    // The browser may refuse to keep a big download (private window, little space): then it is fetched again next visit.
    const kept = await call<boolean>((rid) => ({ type: "cached", rid, repo: model.repo, family: model.family, dtype })).promise.catch(() => true);
    set({ status: "ready", progress: 1, notKept: !kept });
  })().catch((e: unknown) => {
    set({ status: "error", error: e instanceof Error ? e.message : "Couldn't start the AI." });
    throw e;
  });
  const p = starting;
  void p
    .finally(() => {
      starting = null;
    })
    .catch(() => {});
  return p;
}

/** Remove the downloaded model and go back to the server AI. */
export async function removeLocalAi(): Promise<void> {
  const model = localModel(state.modelKey ?? savedChoice());
  try {
    localStorage.removeItem(CHOICE_KEY);
  } catch {
    /* ignore */
  }
  if (model) {
    const dtype = dtypeFor(model) ?? model.dtype;
    await call<boolean>((rid) => ({ type: "remove", rid, repo: model.repo, family: model.family, dtype })).promise.catch(() => false);
  }
  set({ status: "off", modelKey: null, progress: 0, loadedBytes: 0, totalBytes: 0, error: undefined });
}

// One question at a time: the GPU can't run two at once.
let queue: Promise<unknown> = Promise.resolve();

export function generateLocal(system: string, user: string, opts: { maxTokens: number; temperature: number; signal?: AbortSignal }): Promise<string> {
  const run = async () => {
    await startLocalAi();
    if (opts.signal?.aborted) throw new DOMException("Stopped", "AbortError");
    set({ busy: true });
    const { rid, promise } = call<string>((r) => ({ type: "generate", rid: r, system, user, maxTokens: opts.maxTokens, temperature: opts.temperature }));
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
