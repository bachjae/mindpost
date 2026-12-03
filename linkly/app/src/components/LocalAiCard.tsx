"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { pillButton, SettingGroup } from "@/components/SettingRow";
import { Button, ProgressBar } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { availableModels, checkDevice, downloadGB, freeSpaceGB, localAiEnabled, recommendedModel, removeLocalAi, startLocalAi, useLocalAi } from "@/lib/ai/local/engine";
import { localModel } from "@/lib/ai/local/models";
import { cn } from "@/lib/util";

const gb = (n: number) => `${n.toFixed(1)} GB`;

/** Settings: free AI (Gemma or Qwen) that runs on this device. No account, no key. */
export function LocalAiCard() {
  const toast = useToast();
  const s = useLocalAi();
  const [pick, setPick] = useState<string | null>(null);
  const [free, setFree] = useState<number | undefined>();
  const [on, setOn] = useState(false);

  useEffect(() => {
    void checkDevice();
    void freeSpaceGB().then(setFree);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a per-device choice after mount
    setOn(localAiEnabled());
  }, []);

  const models = s.supported ? availableModels() : [];
  const chosen = pick ?? s.modelKey ?? recommendedModel()?.key ?? null;
  const active = on && s.modelKey ? localModel(s.modelKey) : undefined;
  const working = s.status === "downloading" || s.status === "loading";

  const turnOn = async () => {
    if (!chosen) return;
    try {
      await startLocalAi(chosen);
      setOn(true);
      toast("The on-device AI is ready. Your AI features now run on this device.", "good");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't start the AI.", "bad");
    }
  };

  const remove = async () => {
    await removeLocalAi();
    setOn(false);
    toast("Removed. The download was deleted from this device.");
  };

  return (
    <SettingGroup id="local-ai" title="Free AI on this device" note="Your notes never leave it.">
      <div className="space-y-4 py-5">
      {s.supported === false ? (
        <p className="text-[0.9375rem] text-text-2" role="note">
          {s.unsupportedReason}
        </p>
      ) : active && s.status !== "error" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="ui flex items-center gap-2 text-[0.875rem] font-semibold text-text" data-testid="local-ai-on">
              <Check className="size-4 shrink-0 text-good" strokeWidth={2.25} aria-hidden />
              <span>
                On: {active.name}
                {s.status === "loading" ? " (loading…)" : ""}
              </span>
            </span>
            <button type="button" onClick={remove} className={pillButton}>
              Remove
            </button>
          </div>
          {s.notKept && (
            <p className="ui text-[0.8125rem] text-text-2" role="note">
              This browser didn&apos;t keep the download (a private window, or not enough space), so it will download again next time.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-2" role="radiogroup" aria-label="Model">
            {models.map((m) => {
              const selected = chosen === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={working}
                  onClick={() => setPick(m.key)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left transition-colors",
                    selected ? "bg-surface shadow-[var(--shadow)]" : "hover:bg-[var(--track)]",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[0.875rem] font-semibold text-text">
                      <span>{m.name}</span>
                      {m.key === recommendedModel()?.key ? (
                        <span className="text-[0.8125rem] font-normal text-text-2">
                          Suggested here
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[0.8125rem] text-text-2">{m.blurb}</span>
                  </span>
                  <span className="shrink-0 text-[0.875rem] tabular-nums text-text-2">
                    {gb(downloadGB(m))}
                  </span>
                </button>
              );
            })}
            {s.supported === null && <p className="ui text-[0.8125rem] text-text-2">Checking this device…</p>}
          </div>

          {working ? (
            <div className="space-y-2" role="status">
              <ProgressBar value={s.progress} label={s.status === "downloading" ? "Downloading" : "Loading"} />
              <p className="ui text-[0.8125rem] text-text-2">
                {s.status === "downloading"
                  ? `Downloading once: ${gb(s.loadedBytes / 1e9)} of ${gb(s.totalBytes / 1e9)}. You can keep using Stickwell; it picks up where it stopped if interrupted.`
                  : "Loading the model into memory…"}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button onClick={turnOn} disabled={!chosen || !models.length} className="h-12 rounded-full px-7">
                Download and turn on
              </Button>
              {free !== undefined && <span className="text-[0.875rem] text-muted">{gb(free)} free</span>}
            </div>
          )}

          {s.status === "error" && s.error && (
            <p className="ui rounded-xl border border-bad/30 bg-bad-soft px-3.5 py-2.5 text-[0.8125rem] text-bad" role="alert">
              {s.error}
            </p>
          )}
        </>
      )}
      </div>
    </SettingGroup>
  );
}
