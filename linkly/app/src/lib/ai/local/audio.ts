// Pure helpers for turning recorded audio into chunks a speech model can read.

export const SPEECH_RATE = 16_000;

/**
 * Cut long audio into pieces of at most `maxSec`, each ending at the quietest moment in its last
 * few seconds, so words are not chopped in half.
 */
export function splitAudio(samples: Float32Array, rate = SPEECH_RATE, maxSec = 28, searchSec = 6): Float32Array[] {
  const max = Math.floor(maxSec * rate);
  if (samples.length <= max) return samples.length ? [samples] : [];
  const out: Float32Array[] = [];
  const win = Math.floor(rate * 0.2); // 200 ms energy window
  let start = 0;
  while (samples.length - start > max) {
    const hi = start + max;
    const lo = hi - Math.floor(searchSec * rate);
    let best = hi;
    let bestEnergy = Infinity;
    for (let i = lo; i + win <= hi; i += Math.floor(win / 2)) {
      let e = 0;
      for (let j = i; j < i + win; j++) e += samples[j] * samples[j];
      if (e < bestEnergy) {
        bestEnergy = e;
        best = i + Math.floor(win / 2);
      }
    }
    out.push(samples.subarray(start, best));
    start = best;
  }
  if (samples.length - start > rate * 0.3) out.push(samples.subarray(start));
  return out;
}

/** True when the clip is basically silence (speech models make words up for silence). */
export function isSilent(samples: Float32Array, threshold = 0.004): boolean {
  if (!samples.length) return true;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 4) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.ceil(samples.length / 4)) < threshold;
}

/** Join chunk transcripts into readable text: tidy spaces, drop repeated chunk-boundary words and noise tags. */
export function joinTranscripts(parts: string[]): string {
  let out = "";
  for (const raw of parts) {
    const t = raw
      .replace(/\[(?:BLANK_AUDIO|MUSIC|NOISE|SILENCE|INAUDIBLE)\]|\((?:music|applause|laughter|silence)\)/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!t) continue;
    if (!out) {
      out = t;
      continue;
    }
    // A word repeated across the cut ("...the cell" + "cell membrane...") is kept once.
    const last = out.split(" ").slice(-1)[0].toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const first = t.split(" ")[0].toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    out += " " + (last && last === first ? t.split(" ").slice(1).join(" ") : t);
  }
  return out.trim();
}

/** Mix to mono and resample to 16 kHz (linear interpolation is fine for speech). */
export function toMono16k(channels: Float32Array[], rate: number): Float32Array {
  const len = channels[0]?.length ?? 0;
  const mono = new Float32Array(len);
  for (const ch of channels) for (let i = 0; i < len; i++) mono[i] += ch[i] / channels.length;
  if (rate === SPEECH_RATE) return mono;
  const ratio = rate / SPEECH_RATE;
  const out = new Float32Array(Math.floor(len / ratio));
  for (let i = 0; i < out.length; i++) {
    const pos = i * ratio;
    const a = Math.floor(pos);
    const b = Math.min(a + 1, len - 1);
    out[i] = mono[a] + (mono[b] - mono[a]) * (pos - a);
  }
  return out;
}
