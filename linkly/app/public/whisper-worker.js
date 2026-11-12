// Speech-to-text on this device: OpenAI's Whisper model, run in the browser with transformers.js.
// Audio never leaves the computer. The model (about 75 MB) downloads once and is cached by the browser.
// This file is a plain module worker so the app bundle stays small; it is loaded only when the mic is first used.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;

let asr = null;
let loading = null;

function load(model) {
  if (asr) return Promise.resolve(asr);
  if (loading) return loading;
  const files = new Map();
  loading = pipeline("automatic-speech-recognition", model, {
    device: "wasm",
    dtype: "q8",
    progress_callback: (p) => {
      if (p.status !== "progress" || !p.total) return;
      files.set(p.file, { loaded: p.loaded, total: p.total });
      let loaded = 0;
      let total = 0;
      for (const f of files.values()) {
        loaded += f.loaded;
        total += f.total;
      }
      self.postMessage({ type: "progress", value: total ? loaded / total : 0 });
    },
  })
    .then((p) => {
      asr = p;
      self.postMessage({ type: "ready" });
      return p;
    })
    .catch((e) => {
      loading = null;
      self.postMessage({ type: "error", message: String(e?.message ?? e) });
      throw e;
    });
  return loading;
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "load") {
      await load(msg.model);
    } else if (msg.type === "transcribe") {
      const p = await load(msg.model);
      const out = await p(msg.audio, { chunk_length_s: 30, stride_length_s: 5 });
      const text = (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text) ?? "";
      self.postMessage({ type: "result", id: msg.id, text });
    }
  } catch (err) {
    if (msg.type === "transcribe") self.postMessage({ type: "result", id: msg.id, text: "", error: String(err?.message ?? err) });
  }
};
