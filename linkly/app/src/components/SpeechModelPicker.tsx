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
  const auto = speechModel(autoModelId(), gpu);
  const options: { id: SpeechModelChoice; label: string; sub: string; disabled?: boolean }[] = [
    { id: "auto", label: "Auto", sub: `${auto.label} here` },
    { id: "fast", label: "Fast", sub: `${speechModel("fast").sizeMB} MB` },
    { id: "accurate", label: "Accurate", sub: `${speechModel("accurate").sizeMB} MB` },
    { id: "best", label: "Best", sub: gpu.webgpu ? `${speechModel("best", gpu).sizeMB} MB` : "Needs WebGPU", disabled: !gpu.webgpu },
  ];
  const busy = progress !== null && speechState().model?.repo === model.repo;

  return (
    <div className="space-y-2.5 pt-1">
      <div role="radiogroup" aria-label="Speech model" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((o) => {
          const active = choice === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={o.disabled}
              onClick={() => {
                setError(null);
                updateProfile((p) => ({ ...p, speechModel: o.id }));
              }}
              className={cn(
                "ui flex min-w-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition-all disabled:opacity-40",
                active
                  ? "border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] bg-accent-soft/75 text-text shadow-[inset_0_1px_0_var(--border-glow)]"
                  : "border-border bg-surface text-text hover:border-border-strong",
              )}
            >
              <span className="truncate text-[0.84375rem] font-semibold">{o.label}</span>
              <span className="mono truncate text-[0.6875rem] text-text-2">{o.sub}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="min-w-0 flex-1">
          <p className="ui text-[0.84375rem] font-semibold text-text">
            {model.label} <span className="mono font-normal text-muted">· {model.sizeMB} MB</span>
          </p>
          <p className="ui text-[0.78125rem] text-text-2">{model.blurb}</p>
        </div>
        {cached ? (
          <span className="mono inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 text-[0.75rem] font-medium text-text">
            <Check className="size-3.5 text-good" strokeWidth={2.25} aria-hidden /> Downloaded
          </span>
        ) : busy ? (
          <span className="mono inline-flex h-8.5 items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-[0.75rem] font-medium tabular-nums" role="status">
            <Spinner className="size-3.5" /> {Math.round((progress ?? 0) * 100)}%
          </span>
        ) : (
          <Button
            size="sm"
            className="rounded-lg"
            onClick={() => {
              setError(null);
              setProgress(0);
              loadSpeech(model).catch((e) => setError(e instanceof Error ? e.message : "Download failed."));
            }}
          >
            <Download className="size-3.5" strokeWidth={2} aria-hidden /> Download now
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="ui text-[0.8125rem] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
