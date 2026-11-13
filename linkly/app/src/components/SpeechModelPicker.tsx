"use client";
import { useEffect, useState } from "react";
import { Check, Download } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { autoModelId, gpuInfo, modelCached, resolveModel, speechModel, type GpuInfo, type SpeechModel, type SpeechModelChoice } from "@/lib/voice/models";
import { loadSpeech, onSpeech, speechState } from "@/lib/voice/speech";
import { cn } from "@/lib/util";
import { Button, Spinner } from "./ui";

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
  const auto = speechModel(autoModelId(gpu), gpu);
  const options: { id: SpeechModelChoice; label: string; sub: string; disabled?: boolean }[] = [
    { id: "auto", label: "Auto", sub: `${auto.label} on this device` },
    { id: "fast", label: "Fast", sub: `${speechModel("fast").sizeMB} MB` },
    { id: "accurate", label: "Accurate", sub: `${speechModel("accurate").sizeMB} MB` },
    { id: "best", label: "Best", sub: gpu.webgpu ? `${speechModel("best", gpu).sizeMB} MB` : "Needs WebGPU", disabled: !gpu.webgpu },
  ];
  const busy = progress !== null && speechState().model?.repo === model.repo;

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Speech model" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={choice === o.id}
            disabled={o.disabled}
            onClick={() => {
              setError(null);
              updateProfile((p) => ({ ...p, speechModel: o.id }));
            }}
            className={cn("ui flex flex-col items-start rounded-[20px] px-4 py-2.5 text-left transition-colors disabled:opacity-40", choice === o.id ? "bg-ink text-on-primary" : "bg-surface-2 text-text hover:bg-surface-3")}
          >
            <span className="text-[0.9375rem] font-medium">{o.label}</span>
            <span className={cn("text-[0.75rem]", choice === o.id ? "opacity-70" : "text-text-2")}>{o.sub}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-surface-2 p-3.5">
        <div className="min-w-0 flex-1">
          <p className="ui text-[0.9375rem] font-medium">
            {model.label} · {model.sizeMB} MB
          </p>
          <p className="ui text-[0.8125rem] text-text-2">{model.blurb}</p>
        </div>
        {cached ? (
          <span className="ui flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[0.875rem] font-medium">
            <Check className="size-4" strokeWidth={2.25} aria-hidden /> Downloaded
          </span>
        ) : busy ? (
          <span className="ui flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[0.875rem] font-medium tabular-nums" role="status">
            <Spinner className="size-3.5" /> {Math.round((progress ?? 0) * 100)}%
          </span>
        ) : (
          <Button
            size="sm"
            onClick={() => {
              setError(null);
              setProgress(0);
              loadSpeech(model).catch((e) => setError(e instanceof Error ? e.message : "Download failed."));
            }}
          >
            <Download className="size-4" strokeWidth={2} aria-hidden /> Download now
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="ui text-[0.8125rem] text-text-2">
          {error}
        </p>
      )}
    </div>
  );
}
