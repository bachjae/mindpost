// Text-to-speech on this device: Kokoro-82M (Apache-2.0), run in the browser with kokoro-js / transformers.js.
// Nothing is uploaded. The model downloads once (163 MB, or 326 MB for the graphics chip) and is cached by the browser.
import { KokoroTTS } from "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let tts = null;
let loading = null;

function load(opts = { device: "wasm", dtype: "fp16" }) {
  if (tts) return Promise.resolve(tts);
  if (loading) return loading;
  const files = new Map();
  // fp16 on the CPU is the quickest small build (q8 is ~40% slower); on WebGPU the authors recommend fp32.
  loading = KokoroTTS.from_pretrained(MODEL, {
    dtype: opts.dtype,
    device: opts.device,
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
    .then((t) => {
      tts = t;
      self.postMessage({ type: "ready" });
      return t;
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
      await load(msg.opts);
    } else if (msg.type === "speak") {
      const t = await load(msg.opts);
      const out = await t.generate(msg.text, { voice: msg.voice, speed: msg.speed ?? 1 });
      const audio = out.audio;
      self.postMessage({ type: "audio", id: msg.id, audio, rate: out.sampling_rate }, [audio.buffer]);
    }
  } catch (err) {
    if (msg.type === "speak") self.postMessage({ type: "audio", id: msg.id, error: String(err?.message ?? err) });
  }
};
