// Speech-to-text on this device, run in the browser with transformers.js. Audio never leaves the computer.
// Models (Moonshine or Whisper) download once and are cached by the browser.
// A plain module worker so the app bundle stays small; it is loaded only when the mic is first used.
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

env.allowLocalModels = false;

let current = null; // { key, asr, kind }
let loading = null; // { key, promise }

const keyOf = (m) => `${m.repo}|${m.device}|${JSON.stringify(m.dtype)}`;

async function load(m) {
  const key = keyOf(m);
  if (current?.key === key) return current;
  if (loading?.key === key) return loading.promise;
  const files = new Map();
  const promise = (async () => {
    if (current) {
      try {
        await current.asr.dispose();
      } catch {
        /* already gone */
      }
      current = null;
    }
    const asr = await pipeline("automatic-speech-recognition", m.repo, {
      device: m.device,
      dtype: m.dtype,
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
    });
    // Warm up once so the first real sentence isn't slow (shaders compile, buffers allocate).
    await asr(new Float32Array(16000), m.kind === "whisper" ? { language: m.multilingual ? "english" : undefined } : {}).catch(() => {});
    current = { key, asr, kind: m.kind, multilingual: !!m.multilingual };
    self.postMessage({ type: "ready", key });
    return current;
  })();
  loading = { key, promise };
  try {
    return await promise;
  } catch (e) {
    self.postMessage({ type: "error", message: String(e?.message ?? e) });
    throw e;
  } finally {
    if (loading?.key === key) loading = null;
  }
}

/** Moonshine reads short stretches best: cut long audio at its quietest moments, about every 20 seconds. */
function pieces(audio, maxS = 20, minS = 12) {
  const sr = 16000;
  if (audio.length <= maxS * sr) return [audio];
  const out = [];
  let start = 0;
  const win = sr / 10;
  while (audio.length - start > maxS * sr) {
    let best = start + maxS * sr;
    let bestE = Infinity;
    for (let at = start + minS * sr; at + win < start + maxS * sr; at += win) {
      let e = 0;
      for (let i = at; i < at + win; i++) e += audio[i] * audio[i];
      if (e < bestE) {
        bestE = e;
        best = at + win / 2;
      }
    }
    out.push(audio.subarray(start, best));
    start = best;
  }
  out.push(audio.subarray(start));
  return out;
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === "load") {
      await load(msg.model);
    } else if (msg.type === "transcribe") {
      const { asr, kind, multilingual } = await load(msg.model);
      let text = "";
      if (kind === "moonshine") {
        const parts = [];
        for (const p of pieces(msg.audio)) parts.push((await asr(p)).text ?? "");
        text = parts.join(" ");
      } else {
        const out = await asr(msg.audio, { chunk_length_s: 30, stride_length_s: 5, ...(multilingual ? { language: "english", task: "transcribe" } : {}) });
        text = (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text) ?? "";
      }
      self.postMessage({ type: "result", id: msg.id, text });
    }
  } catch (err) {
    if (msg.type === "transcribe") self.postMessage({ type: "result", id: msg.id, text: "", error: String(err?.message ?? err) });
  }
};
