// Free on-device AI (Gemma 4 or Qwen 3), run in the browser with transformers.js on the device's graphics
// chip (WebGPU). A plain module worker so the app bundle stays small; it loads only when the AI is turned on.
// Messages: see src/lib/ai/local/protocol.ts.
import {
  AutoModelForCausalLM,
  AutoProcessor,
  AutoTokenizer,
  Gemma4ForConditionalGeneration,
  InterruptableStoppingCriteria,
  ModelRegistry,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

env.allowLocalModels = false;

const send = (e) => self.postMessage(e);

let family = "gemma4";
let processor = null; // Gemma: processor (wraps the tokenizer). Qwen: the tokenizer.
let model = null;
let loadedRepo = "";
let loading = null;
const stops = new Map();

/** Gemma's parts all run on the GPU (the CPU build can't run its 4-bit word table). */
function deviceFor(fam) {
  return fam === "gemma4" ? { embed_tokens: "webgpu", decoder_model_merged: "webgpu", audio_encoder: "webgpu", vision_encoder: "webgpu" } : "webgpu";
}

async function load(req) {
  if (model && loadedRepo === req.repo) return;
  if (loading) return loading;
  loading = (async () => {
    if (model) await model.dispose?.();
    model = null;
    let last = 0;
    const progress_callback = (info) => {
      if (info.status !== "progress_total") return;
      const now = Date.now();
      if (now - last < 200 && info.loaded < info.total) return;
      last = now;
      send({ type: "load-progress", loaded: info.loaded, total: info.total });
    };
    family = req.family;
    if (req.family === "gemma4") {
      processor = await AutoProcessor.from_pretrained(req.repo);
      model = await Gemma4ForConditionalGeneration.from_pretrained(req.repo, { dtype: req.dtype, device: deviceFor("gemma4"), progress_callback });
    } else {
      processor = await AutoTokenizer.from_pretrained(req.repo);
      model = await AutoModelForCausalLM.from_pretrained(req.repo, { dtype: req.dtype, device: deviceFor("qwen3"), progress_callback });
    }
    loadedRepo = req.repo;
  })();
  try {
    await loading;
  } finally {
    loading = null;
  }
}

async function generate(req) {
  if (!model || !processor) throw new Error("The AI model isn't loaded yet.");
  const stop = new InterruptableStoppingCriteria();
  stops.set(req.rid, stop);
  const sample = req.temperature > 0.3;
  const options = {
    max_new_tokens: req.maxTokens,
    do_sample: sample,
    ...(sample ? { temperature: req.temperature, top_k: 40, top_p: 0.9 } : {}),
    repetition_penalty: 1.05,
    stopping_criteria: stop,
  };
  try {
    if (family === "gemma4") {
      const messages = [
        { role: "system", content: req.system },
        { role: "user", content: [{ type: "text", text: req.user }] },
      ];
      const prompt = processor.apply_chat_template(messages, { enable_thinking: false, add_generation_prompt: true });
      const inputs = await processor(prompt, null, null, { add_special_tokens: false });
      const promptTokens = inputs.input_ids.dims.at(-1);
      const out = await model.generate({ ...inputs, ...options });
      return processor.batch_decode(out.slice(null, [promptTokens, null]), { skip_special_tokens: true })[0] ?? "";
    }
    // Qwen 3: thinking off, so it answers straight away in the JSON asked for.
    const messages = [
      { role: "system", content: req.system },
      { role: "user", content: req.user },
    ];
    const inputs = processor.apply_chat_template(messages, { add_generation_prompt: true, enable_thinking: false, return_dict: true });
    const promptTokens = inputs.input_ids.dims.at(-1);
    const out = await model.generate({ ...inputs, ...options });
    const text = processor.batch_decode(out.slice(null, [promptTokens, null]), { skip_special_tokens: true })[0] ?? "";
    return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  } finally {
    stops.delete(req.rid);
  }
}

self.onmessage = async (ev) => {
  const req = ev.data;
  try {
    switch (req.type) {
      case "load":
        try {
          await load(req);
          send({ type: "load-done" });
        } catch (e) {
          model = null;
          send({ type: "load-error", message: e instanceof Error ? e.message : String(e) });
        }
        break;
      case "generate":
        send({ type: "result", rid: req.rid, text: await generate(req) });
        break;
      case "cached":
        send({ type: "flag", rid: req.rid, value: await ModelRegistry.is_cached(req.repo, { dtype: req.dtype, device: deviceFor(req.family) }) });
        break;
      case "remove":
        await model?.dispose?.();
        model = null;
        loadedRepo = "";
        await ModelRegistry.clear_cache(req.repo, { dtype: req.dtype, device: deviceFor(req.family) });
        send({ type: "flag", rid: req.rid, value: true });
        break;
      case "abort":
        stops.get(req.rid)?.interrupt();
        break;
    }
  } catch (e) {
    if ("rid" in req) send({ type: "error", rid: req.rid, message: e instanceof Error ? e.message : String(e) });
  }
};
