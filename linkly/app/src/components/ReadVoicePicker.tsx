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
        {([["natural", "Natural voice"], ["device", "Device voice"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={engine === id}
            disabled={id === "natural" && !supported}
            onClick={() => updateProfile((p) => ({ ...p, readVoice: id }))}
            className={cn("ui h-11 rounded-full px-4 text-[0.875rem] font-medium transition-colors disabled:opacity-40", engine === id ? "bg-ink text-on-primary" : "bg-surface-2 text-text-2 hover:text-text")}
          >
            {label}
          </button>
        ))}
      </div>
      {engine === "natural" && supported && (
        <>
          <ul className="grid grid-cols-2 gap-2" aria-label="Natural voices">
            {NATURAL_VOICES.map((v) => (
              <li key={v.id} className={cn("flex items-center gap-2 rounded-[20px] py-1.5 pl-4 pr-1.5", voice === v.id ? "bg-ink text-on-primary" : "bg-surface-2")}>
                <button type="button" role="radio" aria-checked={voice === v.id} onClick={() => updateProfile((p) => ({ ...p, readVoiceId: v.id }))} className="ui min-w-0 flex-1 text-left">
                  <span className="block text-[0.9375rem] font-medium">{v.label}</span>
                  <span className={cn("block text-[0.75rem]", voice === v.id ? "opacity-70" : "text-text-2")}>{v.note}</span>
                </button>
                <button
                  type="button"
                  aria-label={playing === v.id ? `Stop ${v.label}` : `Play a sample of ${v.label}`}
                  onClick={() => void sample(v.id)}
                  disabled={!!playing && playing !== v.id}
                  className={cn("flex size-10 shrink-0 items-center justify-center rounded-full disabled:opacity-40", voice === v.id ? "bg-on-primary/15" : "bg-surface")}
                >
                  {playing === v.id ? state.phase === "loading" ? <Spinner className="size-3.5" /> : <Square className="size-3.5 fill-current" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-surface-2 p-3.5">
            <p className="ui min-w-0 flex-1 text-[0.8125rem] text-text-2">
              Kokoro, a voice model that runs on this device{size ? ` (${size} MB, once)` : ""}. Until it&apos;s downloaded, the device voice reads.
            </p>
            {ready ? (
              <span className="ui flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[0.875rem] font-medium">
                <Check className="size-4" strokeWidth={2.25} aria-hidden /> Downloaded
              </span>
            ) : state.phase === "loading" ? (
              <span className="ui flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[0.875rem] font-medium tabular-nums" role="status">
                <Spinner className="size-3.5" /> {Math.round(state.progress * 100)}%
              </span>
            ) : (
              <Button size="sm" onClick={() => void loadNaturalVoice().catch(() => {})}>
                <Download className="size-4" strokeWidth={2} aria-hidden /> Download now
              </Button>
            )}
          </div>
          {state.phase === "failed" && <p role="alert" className="ui text-[0.8125rem] text-text-2">The natural voice couldn&apos;t be loaded here, so the device voice will read.</p>}
        </>
      )}
    </div>
  );
}
