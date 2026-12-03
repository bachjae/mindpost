"use client";
import { useEffect, useState } from "react";
import { pillButton, Segmented, SettingRow } from "./SettingRow";
import { useLinkly } from "@/lib/store/StoreProvider";
import { autoModelId, gpuInfo, modelCached, resolveModel, speechModel, type GpuInfo, type SpeechModel, type SpeechModelChoice } from "@/lib/voice/models";
import { loadSpeech, onSpeech, speechState } from "@/lib/voice/speech";
import { Spinner } from "./ui";

/** Choose the on-device speech model, see its size, and download it ahead of time. */
export function SpeechModelPicker() {
  const { profile, updateProfile } = useLinkly();
  const choice: SpeechModelChoice = profile.speechModel ?? "auto";
  const [gpu, setGpu] = useState<GpuInfo | null>(null);
  const [model, setModel] = useState<SpeechModel | null>(null);
  const [cached, setCached] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const g = await gpuInfo();
      const m = await resolveModel(choice);
      const c = await modelCached(m);
      if (!live) return;
      setGpu(g);
      setModel(m);
      setCached(c);
    })();
    return () => {
      live = false;
    };
  }, [choice]);

  useEffect(
    () =>
      onSpeech((s) => {
        if (s.phase === "loading") setProgress(s.progress);
        else if (s.phase === "ready") {
          setProgress(null);
          setCached(true);
        } else if (s.phase === "failed") {
          setProgress(null);
          setError(s.error ?? "Download failed.");
        }
      }),
    [],
  );

  if (!gpu || !model) return null;
  const auto = speechModel(autoModelId(), gpu);
  const busy = progress !== null && speechState().model?.repo === model.repo;

  return (
    <SettingRow label="Quality" note={error ? <span role="alert" className="text-bad">{error}</span> : `${model.label}, ${model.sizeMB} MB. ${choice === "auto" ? `Auto picks ${auto.label.toLowerCase()} here.` : model.blurb}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Speech model"
          value={choice}
          options={[
            ["auto", "Auto"],
            ["fast", "Fast"],
            ["accurate", "Accurate"],
            ["best", "Best", !gpu.webgpu],
          ]}
          onChange={(v) => {
            setError(null);
            updateProfile((p) => ({ ...p, speechModel: v }));
          }}
        />
        {!cached && (
          <button
            type="button"
            disabled={busy}
            className={pillButton}
            onClick={() => {
              setError(null);
              setProgress(0);
              loadSpeech(model).catch((e) => setError(e instanceof Error ? e.message : "Download failed."));
            }}
          >
            {busy ? (
              <span role="status" className="inline-flex items-center gap-2 tabular-nums">
                <Spinner className="size-3.5" /> {Math.round((progress ?? 0) * 100)}%
              </span>
            ) : (
              "Download now"
            )}
          </button>
        )}
      </div>
    </SettingRow>
  );
}
