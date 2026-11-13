"use client";
// Read text aloud with the device's own voices (no network, no account).

export function speakSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const lang = (document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase();
  const fits = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  // Voices that sound least robotic, where the device has them.
  const good = /natural|neural|premium|enhanced|samantha|daniel|google (us|uk) english/i;
  return fits.find((v) => good.test(v.name)) ?? fits.find((v) => v.default) ?? fits[0] ?? voices[0];
}

/** Browsers cut long utterances off, so speak one sentence at a time. */
function sentences(text: string): string[] {
  const clean = text.replace(/[*_#`>]/g, "").replace(/\s+/g, " ").trim();
  return clean.match(/[^.!?]+[.!?]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? (clean ? [clean] : []);
}

let token = 0;

/** Speak the text; resolves when it finishes (or is stopped). */
export function speak(text: string): Promise<void> {
  if (!speakSupported()) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  const mine = ++token;
  const parts = sentences(text);
  return new Promise((resolve) => {
    if (!parts.length) return resolve();
    const voice = pickVoice();
    let i = 0;
    // Some browsers never fire "end"; don't leave the caller waiting forever.
    const guard = setTimeout(resolve, Math.min(120_000, 4_000 + text.length * 90));
    const done = () => {
      clearTimeout(guard);
      resolve();
    };
    const next = () => {
      if (mine !== token || i >= parts.length) return done();
      const u = new SpeechSynthesisUtterance(parts[i++]);
      if (voice) u.voice = voice;
      u.rate = 1;
      u.onend = next;
      u.onerror = done;
      synth.speak(u);
    };
    next();
  });
}

export function stopSpeaking() {
  token++;
  if (speakSupported()) window.speechSynthesis.cancel();
}
