"use client";
// Speech models that run on this device, picked by what the device can handle.
// Accuracy measured on 40 LibriSpeech clips (word errors; clean / with background noise):
//   whisper-base.en (old default)  10.3% / 21.5%
//   moonshine-base   ("fast")       7.7% / 22.1%  ~125 MB, the quickest
//   whisper-small.en ("accurate")   6.3% / 13.0%  ~250 MB
//   whisper-large-v3-turbo ("best") 4.5% /  7.6%  ~565-760 MB, needs WebGPU (the model OpenWhispr uses)

export type SpeechModelId = "fast" | "accurate" | "best";
export type SpeechModelChoice = "auto" | SpeechModelId;

export interface SpeechModel {
  id: SpeechModelId;
  label: string;
  blurb: string;
  /** Hugging Face repo with ONNX weights. */
  repo: string;
  kind: "whisper" | "moonshine";
  device: "wasm" | "webgpu";
  dtype: string | Record<string, string>;
  sizeMB: number;
  /** Whisper models that know many languages are told to expect English. */
  multilingual?: boolean;
}

export interface GpuInfo {
  webgpu: boolean;
  f16: boolean;
}

export function speechModel(id: SpeechModelId, gpu: GpuInfo = { webgpu: false, f16: false }): SpeechModel {
  if (id === "fast")
    return { id, label: "Fast", blurb: "Quick and light. Good for phones.", repo: "onnx-community/moonshine-base-ONNX", kind: "moonshine", device: "wasm", dtype: { encoder_model: "fp32", decoder_model_merged: "q8" }, sizeMB: 125 };
  if (id === "accurate")
    return { id, label: "Accurate", blurb: "Far fewer mistakes in a noisy room. Best on a laptop.", repo: "onnx-community/whisper-small.en", kind: "whisper", device: "wasm", dtype: "q8", sizeMB: 250 };
  return {
    id,
    label: "Best",
    blurb: "Whisper large-v3-turbo, the model OpenWhispr uses. Experimental: needs a good graphics chip (WebGPU).",
    repo: "onnx-community/whisper-large-v3-turbo",
    kind: "whisper",
    device: "webgpu",
    dtype: gpu.f16 ? { encoder_model: "q4f16", decoder_model_merged: "q4f16" } : "q4",
    sizeMB: gpu.f16 ? 565 : 760,
    multilingual: true,
  };
}

let gpuProbe: Promise<GpuInfo> | null = null;

/** Whether this browser can run models on the graphics chip. Asked once. */
export function gpuInfo(): Promise<GpuInfo> {
  if (gpuProbe) return gpuProbe;
  gpuProbe = (async () => {
    try {
      const gpu = (navigator as { gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> } }).gpu;
      // Some browsers never answer; don't let that hold up the microphone.
      const adapter = gpu ? await Promise.race([gpu.requestAdapter(), new Promise<null>((r) => setTimeout(() => r(null), 2500))]) : null;
      return { webgpu: !!adapter, f16: !!adapter?.features.has("shader-f16") };
    } catch {
      return { webgpu: false, f16: false };
    }
  })();
  return gpuProbe;
}

export function isPhone(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
}

/** Auto: the best model this device can run without strain. "Best" (WebGPU) is opt-in until it's been tried on real
 *  graphics chips; Fast and Accurate are tested end to end in a browser. */
export function autoModelId(): SpeechModelId {
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if (isPhone() || mem < 4) return "fast";
  return "accurate";
}

/** The model to use for a saved choice. "best" quietly becomes "accurate" where there's no WebGPU. */
export async function resolveModel(choice: SpeechModelChoice | undefined): Promise<SpeechModel> {
  const gpu = await gpuInfo();
  let id: SpeechModelId = !choice || choice === "auto" ? autoModelId() : choice;
  if (id === "best" && !gpu.webgpu) id = "accurate";
  return speechModel(id, gpu);
}

/** Whether a model's files are already in the browser's cache (so it works offline and starts at once). */
export async function modelCached(m: SpeechModel): Promise<boolean> {
  try {
    if (typeof caches === "undefined") return false;
    const cache = await caches.open("transformers-cache");
    const keys = await cache.keys();
    return keys.some((k) => k.url.includes(m.repo) && k.url.includes(".onnx"));
  } catch {
    return false;
  }
}
