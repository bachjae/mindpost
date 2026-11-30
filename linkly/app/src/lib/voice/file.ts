"use client";
// A recording (a lecture on your phone, a voice memo, a video) turned into text on this device.
// The file is decoded by the browser, cut at its quiet moments, and written down a piece at a time
// by the same speech model dictation uses. Nothing is uploaded.
import { tidy } from "./clean";
import type { SpeechModel } from "./models";
import { transcribe } from "./speech";

const RATE = 16_000;

export const AUDIO_FILE = /\.(mp3|m4a|wav|ogg|oga|opus|webm|aac|flac|mp4|mov|m4v|3gp|amr)$/i;

export function isAudioFile(file: { name: string; type: string }): boolean {
  return /^(audio|video)\//.test(file.type) || AUDIO_FILE.test(file.name);
}

/** Cut long audio into pieces of at most `maxS` seconds, each cut at the quietest moment in its last stretch. */
export function cutAtPauses(audio: Float32Array, maxS = 26, minS = 14, rate = RATE): Float32Array[] {
  if (audio.length <= maxS * rate) return [audio];
  const out: Float32Array[] = [];
  const win = Math.floor(rate / 10);
  let start = 0;
  while (audio.length - start > maxS * rate) {
    let best = start + maxS * rate;
    let bestE = Infinity;
    for (let at = start + minS * rate; at + win < start + maxS * rate; at += win) {
      let e = 0;
      for (let i = at; i < at + win; i++) e += audio[i] * audio[i];
      if (e < bestE) {
        bestE = e;
        best = at + (win >> 1);
      }
    }
    out.push(audio.slice(start, best));
    start = best;
  }
  out.push(audio.slice(start));
  return out;
}

/** Decode any audio (or video) file the browser can play into 16 kHz mono samples. */
export async function decodeAudio(file: Blob): Promise<Float32Array> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx({ sampleRate: RATE });
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const mono = new Float32Array(buf.length);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < data.length; i++) mono[i] += data[i] / buf.numberOfChannels;
    }
    // A browser that ignored the requested rate: step through the samples to bring it to 16 kHz.
    if (buf.sampleRate === RATE) return mono;
    const ratio = buf.sampleRate / RATE;
    const out = new Float32Array(Math.floor(mono.length / ratio));
    for (let i = 0; i < out.length; i++) out[i] = mono[Math.floor(i * ratio)];
    return out;
  } catch {
    throw new Error("This recording couldn't be opened. Try an MP3, M4A or WAV file.");
  } finally {
    void ctx.close().catch(() => {});
  }
}

/**
 * Write a recording down. `onProgress` gets how far along it is (0..1) and the text so far,
 * so the words appear as they are heard. Stops early when `signal` aborts (the text so far is returned).
 */
export async function transcribeFile(file: Blob, model: SpeechModel, onProgress?: (done: number, text: string) => void, signal?: AbortSignal): Promise<string> {
  const audio = await decodeAudio(file);
  if (audio.length < RATE / 2) throw new Error("This recording is too short to hear anything in.");
  const pieces = cutAtPauses(audio);
  let text = "";
  for (let i = 0; i < pieces.length; i++) {
    if (signal?.aborted) break;
    onProgress?.(i / pieces.length, text);
    const part = tidy(await transcribe(pieces[i], model));
    if (part) text += (text ? " " : "") + part;
  }
  onProgress?.(1, text);
  return text;
}
