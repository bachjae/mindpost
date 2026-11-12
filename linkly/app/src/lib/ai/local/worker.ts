/// <reference lib="webworker" />
// Runs the AI models inside the browser, off the main thread, so the page stays smooth.
// Gemma 4 answers Lin's prompts (text and photos); Whisper turns recorded audio into text.
import {
  AutoProcessor,
  Gemma4ForConditionalGeneration,
  InterruptableStoppingCriteria,
  ModelRegistry,
  RawImage,
  TextStreamer,
  pipeline,
} from "@huggingface/transformers";
import { isSilent, joinTranscripts, splitAudio } from "./audio";
import type { WorkerEvent, WorkerRequest } from "./protocol";

/* eslint-disable @typescript-eslint/no-explicit-any -- the model library's types are looser than its runtime */
const ctx = self as unknown as DedicatedWorkerGlobalScope;
const send = (e: WorkerEvent) => ctx.postMessage(e);

let processor: any = null;
let model: any = null;
let loadedRepo = "";
let loading: Promise<void> | null = null;
const stops = new Map<number, InstanceType<typeof InterruptableStoppingCriteria>>();

async function hasWebGpu(): Promise<boolean> {
  try {
    const gpu = (navigator as any).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

async function load(repo: string, dtype: Record<string, string>, device: Record<string, string>) {
  if (model && loadedRepo === repo) return;
  if (loading) return loading;
  loading = (async () => {
    if (model) await model.dispose?.();
    model = null;
    let last = 0;
    processor = await AutoProcessor.from_pretrained(repo);
    model = await Gemma4ForConditionalGeneration.from_pretrained(repo, {
      dtype: dtype as any,
      device: device as any,
      progress_callback: (info: any) => {
        if (info.status !== "progress_total") return;
        const now = Date.now();
        if (now - last < 200 && info.loaded < info.total) return;
        last = now;
        send({ type: "load-progress", loaded: info.loaded, total: info.total });
      },
    });
    loadedRepo = repo;
  })();
  try {
    await loading;
  } finally {
    loading = null;
  }
}

async function generate(req: Extract<WorkerRequest, { type: "generate" }>): Promise<string> {
  if (!model || !processor) throw new Error("The AI model isn't loaded yet.");
  const content: any[] = [];
  if (req.image) content.push({ type: "image" });
  content.push({ type: "text", text: req.user });
  const messages = [
    { role: "system", content: req.system },
    { role: "user", content },
  ];
  const prompt = processor.apply_chat_template(messages, { enable_thinking: false, add_generation_prompt: true });
  const image = req.image ? await RawImage.fromBlob(req.image) : null;
  const inputs = await processor(prompt, image, null, { add_special_tokens: false });
  const promptTokens = inputs.input_ids.dims.at(-1);
  const stop = new InterruptableStoppingCriteria();
  stops.set(req.rid, stop);
  let count = 0;
  let lastSent = 0;
  const streamer = new TextStreamer(processor.tokenizer, {
    skip_prompt: true,
    skip_special_tokens: true,
    callback_function: () => {},
    token_callback_function: () => {
      count++;
      const now = Date.now();
      if (now - lastSent > 250) {
        lastSent = now;
        send({ type: "tokens", rid: req.rid, count });
      }
    },
  });
  try {
    const sample = req.temperature > 0.3;
    const out = await model.generate({
      ...inputs,
      max_new_tokens: req.maxTokens,
      do_sample: sample,
      ...(sample ? { temperature: req.temperature, top_k: 64, top_p: 0.95 } : {}),
      repetition_penalty: 1.05,
      streamer,
      stopping_criteria: stop,
    });
    return processor.batch_decode(out.slice(null, [promptTokens, null]), { skip_special_tokens: true })[0] ?? "";
  } finally {
    stops.delete(req.rid);
  }
}

// ---- speech to text ----
let asr: any = null;
let asrRepo = "";

async function speech(req: Extract<WorkerRequest, { type: "speech" }>): Promise<string> {
  if (!asr || asrRepo !== req.repo) {
    const gpu = await hasWebGpu();
    asr = await pipeline("automatic-speech-recognition", req.repo, {
      device: gpu ? "webgpu" : "wasm",
      dtype: (gpu ? { encoder_model: "fp32", decoder_model_merged: "q4" } : "q8") as any,
      progress_callback: (info: any) => {
        if (info.status === "progress_total") send({ type: "speech-progress", rid: req.rid, done: 0, total: 0, text: "", downloading: info.progress / 100 });
      },
    });
    asrRepo = req.repo;
  }
  const chunks = splitAudio(req.audio);
  const parts: string[] = [];
  const stop = new InterruptableStoppingCriteria();
  stops.set(req.rid, stop);
  try {
    for (let i = 0; i < chunks.length; i++) {
      if ((stop as any).interrupted) break;
      if (!isSilent(chunks[i])) {
        const out = await asr(chunks[i], { task: "transcribe", ...(req.language ? { language: req.language } : {}), return_timestamps: false });
        parts.push(String((Array.isArray(out) ? out[0]?.text : out?.text) ?? ""));
      }
      send({ type: "speech-progress", rid: req.rid, done: i + 1, total: chunks.length, text: joinTranscripts(parts) });
    }
  } finally {
    stops.delete(req.rid);
  }
  return joinTranscripts(parts);
}

ctx.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  try {
    switch (req.type) {
      case "load":
        try {
          await load(req.repo, req.dtype, req.device);
          send({ type: "load-done" });
        } catch (e) {
          model = null;
          send({ type: "load-error", message: e instanceof Error ? e.message : String(e) });
        }
        break;
      case "generate":
        send({ type: "result", rid: req.rid, text: await generate(req) });
        break;
      case "speech":
        send({ type: "result", rid: req.rid, text: await speech(req) });
        break;
      case "cached":
        send({ type: "flag", rid: req.rid, value: await ModelRegistry.is_cached(req.repo, { dtype: req.dtype as any, device: req.device as any }) });
        break;
      case "remove":
        await model?.dispose?.();
        model = null;
        loadedRepo = "";
        await (ModelRegistry as any).clear_cache(req.repo, { dtype: req.dtype, device: req.device });
        send({ type: "flag", rid: req.rid, value: true });
        break;
      case "abort":
        stops.get(req.rid)?.interrupt();
        break;
      case "unload":
        await model?.dispose?.();
        model = null;
        loadedRepo = "";
        break;
    }
  } catch (e) {
    if ("rid" in req) send({ type: "error", rid: req.rid, message: e instanceof Error ? e.message : String(e) });
  }
};
