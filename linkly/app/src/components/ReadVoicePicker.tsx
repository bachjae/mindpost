"use client";
import { useEffect, useState } from "react";
import { Play, Square } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { NATURAL_VOICES, defaultReadVoice, loadNaturalVoice, naturalCached, naturalSizeMB, naturalSupported, naturalVoiceState, onNaturalVoice, previewVoice, stopSpeaking, type NaturalVoiceId } from "@/lib/voice/speak";
import { pillButton, Segmented, SettingRow } from "./SettingRow";
import { Spinner } from "./ui";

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
    <>
      <SettingRow label="Voice" note={engine === "natural" && supported ? (state.phase === "failed" ? "Couldn't be loaded here, so the device voice will read." : `Runs on this device.${!ready && size ? ` ${size} MB, downloaded once.` : ""}`) : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Reading voice"
            value={engine}
            options={[
              ["natural", "Natural", !supported],
              ["device", "Device"],
            ]}
            onChange={(v) => updateProfile((p) => ({ ...p, readVoice: v }))}
          />
          {engine === "natural" && supported && !ready && (
            <button type="button" disabled={state.phase === "loading"} onClick={() => void loadNaturalVoice().catch(() => {})} className={pillButton}>
              {state.phase === "loading" ? (
                <span role="status" className="inline-flex items-center gap-2 tabular-nums">
                  <Spinner className="size-3.5" /> {Math.round(state.progress * 100)}%
                </span>
              ) : (
                "Download now"
              )}
            </button>
          )}
        </div>
      </SettingRow>
      {engine === "natural" && supported && (
        <SettingRow label="Speaker" labelId="speaker-label">
          <div className="flex items-center gap-2">
            <select
              aria-labelledby="speaker-label"
              value={voice}
              onChange={(e) => updateProfile((p) => ({ ...p, readVoiceId: e.target.value as NaturalVoiceId }))}
              className="pick"
            >
              {NATURAL_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.note})
                </option>
              ))}
            </select>
            <button type="button" aria-label={playing ? "Stop" : "Play a sample"} onClick={() => void sample(voice)} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--track)] transition-colors hover:bg-surface-3">
              {playing ? state.phase === "loading" ? <Spinner className="size-3.5" /> : <Square className="size-3 fill-current" aria-hidden /> : <Play className="size-3.5 fill-current" aria-hidden />}
            </button>
          </div>
        </SettingRow>
      )}
    </>
  );
}
