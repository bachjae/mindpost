"use client";
import { useEffect, useState } from "react";
import { Check, Download, Play, Square } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { NATURAL_VOICES, defaultReadVoice, loadNaturalVoice, naturalCached, naturalSizeMB, naturalSupported, naturalVoiceState, onNaturalVoice, previewVoice, stopSpeaking, type NaturalVoiceId } from "@/lib/voice/speak";
import { cn } from "@/lib/util";
import { Button, Spinner } from "./ui";

/** How replies and lessons are read aloud: a natural voice on this device, or the device's own. */
export function ReadVoicePicker() {
  const { profile, updateProfile } = useLinkly();
  const [fallback, setFallback] = useState<"natural" | "device">("natural");
  const engine = profile.readVoice ?? fallback;
  const [size, setSize] = useState<number | null>(null);
  const voice: NaturalVoiceId = profile.readVoiceId ?? "af_heart";
  const [state, setState] = useState(naturalVoiceState());
  const [cached, setCached] = useState(false);
  const [playing, setPlaying] = useState<NaturalVoiceId | null>(null);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection after mount
    setSupported(naturalSupported());
    setFallback(defaultReadVoice());
    void naturalCached().then(setCached);
    void naturalSizeMB().then(setSize);
    return onNaturalVoice(setState);
  }, []);

  const ready = state.phase === "ready" || cached;
  const sample = async (id: NaturalVoiceId) => {
    if (playing) {
      stopSpeaking();
      setPlaying(null);
      return;
    }
    setPlaying(id);
    try {
      await previewVoice(id);
    } finally {
      setPlaying(null);
    }
  };

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Reading voice" className="flex flex-wrap gap-2">
        {(
          [
            ["natural", "Natural voice"],
            ["device", "Device voice"],
          ] as const
        ).map(([id, label]) => {
          const active = engine === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={id === "natural" && !supported}
              onClick={() => updateProfile((p) => ({ ...p, readVoice: id }))}
              className={cn(
                "ui h-9 rounded-xl border px-3.5 text-[0.8125rem] font-medium transition-all disabled:opacity-40",
                active
                  ? "border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] bg-accent-soft font-semibold text-accent shadow-[inset_0_1px_0_var(--border-glow)]"
                  : "border-border bg-surface text-text-2 hover:border-border-strong hover:text-text",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {engine === "natural" && supported && (
        <>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Natural voices">
            {NATURAL_VOICES.map((v) => {
              const active = voice === v.id;
              return (
                <li
                  key={v.id}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border py-2 pl-3.5 pr-2 transition-colors",
                    active
                      ? "border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] bg-accent-soft/75"
                      : "border-border bg-surface hover:border-border-strong",
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => updateProfile((p) => ({ ...p, readVoiceId: v.id }))}
                    className="ui min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-[0.875rem] font-semibold text-text">{v.label}</span>
                    <span className="block truncate text-[0.75rem] text-text-2">{v.note}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={playing === v.id ? `Stop ${v.label}` : `Play a sample of ${v.label}`}
                    onClick={() => void sample(v.id)}
                    disabled={!!playing && playing !== v.id}
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-40",
                      active
                        ? "border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-surface text-accent"
                        : "border-border bg-surface-2 text-text-2 hover:text-text",
                    )}
                  >
                    {playing === v.id ? (
                      state.phase === "loading" ? (
                        <Spinner className="size-3.5" />
                      ) : (
                        <Square className="size-3 fill-current" aria-hidden />
                      )
                    ) : (
                      <Play className="size-3.5 fill-current" aria-hidden />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
            <p className="ui min-w-0 basis-full sm:basis-0 sm:flex-1 text-[0.8125rem] text-text-2">
              Kokoro neural voice running locally{size ? <span className="mono"> ({size} MB once)</span> : ""}. Falls back to device voice until downloaded.
            </p>
            {ready ? (
              <span className="mono inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 text-[0.75rem] font-medium text-text">
                <Check className="size-3.5 text-good" strokeWidth={2.25} aria-hidden /> Downloaded
              </span>
            ) : state.phase === "loading" ? (
              <span className="mono inline-flex h-8.5 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-[0.75rem] font-medium tabular-nums" role="status">
                <Spinner className="size-3.5" /> {Math.round(state.progress * 100)}%
              </span>
            ) : (
              <Button size="sm" onClick={() => void loadNaturalVoice().catch(() => {})} className="rounded-lg">
                <Download className="size-3.5" strokeWidth={2} aria-hidden /> Download now
              </Button>
            )}
          </div>

          {state.phase === "failed" && (
            <p role="alert" className="ui text-[0.8125rem] text-text-2">
              The natural voice couldn&apos;t be loaded here, so the device voice will read.
            </p>
          )}
        </>
      )}
    </div>
  );
}
