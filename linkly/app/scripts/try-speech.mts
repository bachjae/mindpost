// Manual check: run a WAV file through the same speech model and chunking the browser uses.
//   npx tsx scripts/try-speech.mts clip.wav
import { readFileSync } from "node:fs";
import { pipeline, env } from "@huggingface/transformers";
import { isSilent, joinTranscripts, splitAudio, toMono16k } from "../src/lib/ai/local/audio";
import { WHISPER } from "../src/lib/ai/local/models";

if (process.env.HF_CACHE) env.cacheDir = process.env.HF_CACHE;
const buf = readFileSync(process.argv[2]);
// Minimal PCM16 WAV reader.
const channels = buf.readUInt16LE(22);
const rate = buf.readUInt32LE(24);
const dataAt = buf.indexOf("data") + 8;
const n = Math.floor((buf.length - dataAt) / 2 / channels);
const chans = Array.from({ length: channels }, () => new Float32Array(n));
for (let i = 0; i < n; i++) for (let c = 0; c < channels; c++) chans[c][i] = buf.readInt16LE(dataAt + (i * channels + c) * 2) / 32768;
let audio = toMono16k(chans, rate);
const repeat = Number(process.env.REPEAT || 1);
if (repeat > 1) {
  const long = new Float32Array(audio.length * repeat);
  for (let i = 0; i < repeat; i++) long.set(audio, i * audio.length);
  audio = long;
}
const asr = await pipeline("automatic-speech-recognition", WHISPER.repo, { dtype: "q8" as never });
const chunks = splitAudio(audio);
const parts: string[] = [];
const t = Date.now();
for (const c of chunks) {
  if (isSilent(c)) continue;
  const out = (await asr(c, { task: "transcribe", return_timestamps: false } as never)) as { text: string };
  parts.push(out.text);
}
console.log(`${(audio.length / 16000).toFixed(0)}s of audio, ${chunks.length} chunk(s), ${((Date.now() - t) / 1000).toFixed(1)}s`);
console.log(joinTranscripts(parts));
