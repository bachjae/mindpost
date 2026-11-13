"use client";
// Read text aloud. By default with Kokoro, a natural-sounding voice model that runs on this device
// (public/tts-worker.js, ~90 MB once). Until it's downloaded, or if it can't run, the device's own voices read instead.

export type ReadVoiceEngine = "natural" | "device";

export const NATURAL_VOICES = [
  { id: "af_heart", label: "Heart", note: "US, warm" },
  { id: "af_bella", label: "Bella", note: "US, bright" },
  { id: "bf_emma", label: "Emma", note: "British" },
  { id: "am_michael", label: "Michael", note: "US, deeper" },
] as const;
export type NaturalVoiceId = (typeof NATURAL_VOICES)[number]["id"];
/** The build that suits this device: on the graphics chip when there is one (much faster), else a small CPU build. */
async function naturalBuild(): Promise<{ device: "webgpu" | "wasm"; dtype: "fp32" | "fp16"; sizeMB: number }> {
  const { gpuInfo } = await import("./models");
  return (await gpuInfo()).webgpu ? { device: "webgpu", dtype: "fp32", sizeMB: 326 } : { device: "wasm", dtype: "fp16", sizeMB: 163 };
}
export async function naturalSizeMB(): Promise<number> {
  return (await naturalBuild()).sizeMB;
}

const phoneLike = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
/** Phones read with their own voices unless the student picks the natural one (it's slow on a phone's processor). */
export function defaultReadVoice(): ReadVoiceEngine {
  return phoneLike() ? "device" : "natural";
}

// Settings from the profile, kept here so speak() can be called from anywhere.
let prefs: { engine: ReadVoiceEngine; voice: NaturalVoiceId } = { engine: "natural", voice: "af_heart" };
export function setReadVoice(engine?: ReadVoiceEngine, voice?: NaturalVoiceId) {
  prefs = { engine: engine ?? defaultReadVoice(), voice: voice ?? "af_heart" };
}

export function speakSupported(): boolean {
  return typeof window !== "undefined" && (("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") || naturalSupported());
}

export function naturalSupported(): boolean {
  return typeof window !== "undefined" && typeof Worker !== "undefined" && typeof WebAssembly !== "undefined" && typeof AudioContext !== "undefined";
}

/** Browsers cut long utterances off, and Kokoro reads best a sentence at a time. */
function sentences(text: string): string[] {
  const clean = text.replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();
  const parts = clean.match(/[^.!?]+[.!?]*["')\]]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? (clean ? [clean] : []);
  // Very long sentences are split at commas so the first sound comes quickly.
  return parts.flatMap((s) => (s.length > 220 ? s.split(/(?<=[,;:])\s+/) : [s]));
}

// ---------- the natural voice (Kokoro in a worker) ----------

type Phase = "idle" | "loading" | "ready" | "failed";
let worker: Worker | null = null;
let phase: Phase = "idle";
let progress = 0;
const listeners = new Set<(s: { phase: Phase; progress: number }) => void>();
const pending = new Map<number, (r: { audio?: Float32Array; rate?: number; error?: string }) => void>();
let seq = 0;
let readyWaiters: { ok: () => void; fail: (e: Error) => void }[] = [];

function setPhase(p: Phase, value = progress) {
  phase = p;
  progress = value;
  listeners.forEach((l) => l({ phase, progress }));
}

export function naturalVoiceState() {
  return { phase, progress };
}

export function onNaturalVoice(l: (s: { phase: Phase; progress: number }) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function boot(): Worker {
  if (worker) return worker;
  worker = new Worker("/tts-worker.js", { type: "module" });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data as { type: string; value?: number; id?: number; audio?: Float32Array; rate?: number; error?: string; message?: string };
    if (m.type === "progress") setPhase("loading", m.value ?? 0);
    else if (m.type === "ready") {
      setPhase("ready", 1);
      readyWaiters.forEach((w) => w.ok());
      readyWaiters = [];
    } else if (m.type === "error") failNatural(m.message ?? "The voice could not be loaded.");
    else if (m.type === "audio" && m.id !== undefined) {
      pending.get(m.id)?.({ audio: m.audio, rate: m.rate, error: m.error });
      pending.delete(m.id);
    }
  };
  worker.onerror = () => failNatural("The voice could not be loaded. Check your connection.");
  return worker;
}

function failNatural(message: string) {
  setPhase("failed");
  readyWaiters.forEach((w) => w.fail(new Error(message)));
  readyWaiters = [];
  pending.forEach((r) => r({ error: message }));
  pending.clear();
  worker?.terminate();
  worker = null;
}

/** Download the natural voice (no-op when it's there). Resolves when it can speak. */
export function loadNaturalVoice(): Promise<void> {
  if (phase === "ready") return Promise.resolve();
  const w = boot();
  return new Promise((ok, fail) => {
    readyWaiters.push({ ok, fail });
    if (phase !== "loading") {
      setPhase("loading", 0);
      void naturalBuild().then((opts) => w.postMessage({ type: "load", opts }));
    }
  });
}

async function synthesize(text: string, voice: NaturalVoiceId): Promise<{ audio: Float32Array; rate: number }> {
  const id = ++seq;
  const opts = await naturalBuild();
  return new Promise((resolve, reject) => {
    pending.set(id, (r) => (r.audio && r.rate ? resolve({ audio: r.audio, rate: r.rate }) : reject(new Error(r.error ?? "No audio"))));
    boot().postMessage({ type: "speak", id, text, voice, opts });
  });
}

let ctx: AudioContext | null = null;
let source: AudioBufferSourceNode | null = null;

function audioContext(): AudioContext {
  if (!ctx || ctx.state === "closed") ctx = new AudioContext();
  return ctx;
}

// Browsers only allow sound after the person has touched the page; wake the audio on the first touch.
if (typeof window !== "undefined") {
  const unlock = () => {
    void audioContext().resume().catch(() => {});
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

function play(audio: Float32Array, rate: number, isCurrent: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (!isCurrent()) return resolve();
    const ac = audioContext();
    void ac.resume().catch(() => {});
    const buf = ac.createBuffer(1, audio.length, rate);
    buf.copyToChannel(audio as Float32Array<ArrayBuffer>, 0);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(ac.destination);
    source = src;
    src.onended = () => {
      if (source === src) source = null;
      resolve();
    };
    src.start();
  });
}

async function speakNatural(parts: string[], voice: NaturalVoiceId, isCurrent: () => boolean) {
  // Make the next sentence while this one plays, so there's no gap.
  let next = synthesize(parts[0], voice);
  for (let i = 0; i < parts.length && isCurrent(); i++) {
    const { audio, rate } = await next;
    if (i + 1 < parts.length) next = synthesize(parts[i + 1], voice);
    await play(audio, rate, isCurrent);
  }
}

// ---------- the device voice ----------

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase();
  const fits = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  // Voices that sound least robotic, where the device has them.
  const good = /natural|neural|premium|enhanced|samantha|daniel|google (us|uk) english/i;
  return fits.find((v) => good.test(v.name)) ?? fits.find((v) => v.default) ?? fits[0] ?? voices[0];
}

/** Reads with the device's voices. Resolves false if the device can't speak at all (no voices, an error at once). */
function speakDevice(parts: string[], isCurrent: () => boolean, chars: number): Promise<boolean> {
  if (!("speechSynthesis" in window)) return Promise.resolve(false);
  const synth = window.speechSynthesis;
  synth.cancel();
  return new Promise((resolve) => {
    const voice = pickVoice();
    let i = 0;
    let started = false;
    // Some browsers never fire "end"; don't leave the caller waiting forever.
    const guard = setTimeout(() => resolve(true), Math.min(120_000, 4_000 + chars * 90));
    const done = (ok: boolean) => {
      clearTimeout(guard);
      resolve(ok);
    };
    const next = () => {
      if (!isCurrent() || i >= parts.length) return done(true);
      const u = new SpeechSynthesisUtterance(parts[i++]);
      if (voice) u.voice = voice;
      u.rate = 1;
      u.onstart = () => (started = true);
      u.onend = next;
      u.onerror = () => done(started);
      synth.speak(u);
    };
    next();
  });
}

let cachedProbe: Promise<boolean> | null = null;
/** Whether Kokoro's files are already in the browser (then loading takes seconds, not a download). */
export function naturalCached(): Promise<boolean> {
  if (cachedProbe) return cachedProbe;
  cachedProbe = (async () => {
    try {
      const keys = await (await caches.open("transformers-cache")).keys();
      return keys.some((k) => k.url.includes("Kokoro-82M") && k.url.includes(".onnx"));
    } catch {
      return false;
    }
  })();
  return cachedProbe;
}

/** Warm the natural voice up in the background once it has been downloaded before. */
export function prepareNaturalVoice() {
  if (prefs.engine !== "natural" || !naturalSupported() || phase !== "idle") return;
  void naturalCached().then((yes) => {
    if (yes && prefs.engine === "natural") loadNaturalVoice().catch(() => {});
  });
}

const within = <T,>(p: Promise<T>, ms: number) => Promise.race([p.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);

// ---------- the one entry point ----------

let token = 0;

/** Speak the text; resolves when it finishes (or is stopped). */
export async function speak(text: string): Promise<void> {
  if (!speakSupported()) return;
  stopSpeaking();
  const mine = ++token;
  const isCurrent = () => mine === token;
  const parts = sentences(text);
  if (!parts.length) return;
  const natural = prefs.engine === "natural" && naturalSupported() && phase !== "failed";
  if (natural) {
    // Already downloaded: wait the few seconds it takes to start. Not yet: start the download, read with the device meanwhile.
    const loading = loadNaturalVoice();
    loading.catch(() => {});
    const ready = phase === "ready" || (await within(loading, (await naturalCached()) ? 15_000 : 1_500));
    if (!isCurrent()) return;
    if (ready) {
      try {
        return await speakNatural(parts, prefs.voice, isCurrent);
      } catch {
        /* fall back to the device voice below */
      }
    }
  }
  if (!isCurrent()) return;
  const spoke = await speakDevice(parts, isCurrent, text.length);
  // No device voices here: wait for the natural voice instead of skipping the text.
  if (!spoke && natural && isCurrent()) {
    try {
      await loadNaturalVoice();
      if (isCurrent()) await speakNatural(parts, prefs.voice, isCurrent);
    } catch {
      /* nothing can speak here */
    }
  }
}

export function stopSpeaking() {
  token++;
  try {
    source?.stop();
  } catch {
    /* already stopped */
  }
  source = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** A short sample in the chosen voice, for Settings. */
export async function previewVoice(voice: NaturalVoiceId): Promise<void> {
  stopSpeaking();
  const mine = ++token;
  await loadNaturalVoice();
  await speakNatural(["Hi! I'll read your notes and answers aloud, like this."], voice, () => mine === token);
}
