"use client";
// Small rewards for an answer: a soft two-note chime (or a low note when wrong) and a tap of vibration.
// Off when the student turns effects off in Settings or asks their device for less motion.
let ctx: AudioContext | null = null;
let enabled = true;

export function setEffects(on: boolean | undefined) {
  enabled = on !== false;
}

function tone(freq: number, at: number, len: number, gain = 0.05) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + at);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + len);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + len + 0.02);
}

export function fx(kind: "right" | "wrong" | "win") {
  if (!enabled || typeof window === "undefined") return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate?.(kind === "wrong" ? [18, 40, 18] : kind === "win" ? [12, 30, 12, 30, 24] : 12);
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    ctx ??= new Ctx();
    if (ctx.state === "suspended") void ctx.resume();
    if (kind === "right") {
      tone(660, 0, 0.12);
      tone(880, 0.09, 0.18);
    } else if (kind === "wrong") tone(196, 0, 0.22, 0.045);
    else [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2));
  } catch {
    /* no sound on this device: fine */
  }
}
