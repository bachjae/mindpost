"use client";
import { useEffect, useState } from "react";
import { Check, Cpu } from "lucide-react";
import { Button, Card, IconTile, ProgressBar } from "@/components/ui";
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
    <Card className="space-y-4" id="local-ai">
      <div className="flex items-center gap-3">
        <IconTile>
          <Cpu strokeWidth={1.75} />
        </IconTile>
        <div>
          <h2 className="text-[1.25rem]">Free AI on this device</h2>
          <p className="ui text-[0.8125rem] text-text-2">Open models (Gemma or Qwen) run inside the app. No account, no key, and your notes never leave the device.</p>
        </div>
      </div>

      {s.supported === false ? (
        <p className="ui rounded-[22px] border border-dashed border-ink p-3 text-[0.875rem]" role="note">
          {s.unsupportedReason}
        </p>
      ) : active && s.status !== "error" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui flex h-10 items-center gap-1.5 text-[0.875rem] font-semibold" data-testid="local-ai-on">
            <Check className="size-4" aria-hidden /> On: {active.name}
            {s.status === "loading" ? " (loading…)" : ""}
          </span>
          {s.notKept && (
            <p className="ui w-full text-[0.8125rem] text-text-2" role="note">
              This browser didn&apos;t keep the download (a private window, or not enough space), so it will download again next time.
            </p>
          )}
          <Button size="sm" variant="ghost" onClick={remove}>
            Remove
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-2" role="radiogroup" aria-label="Model">
            {models.map((m) => (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={chosen === m.key}
                disabled={working}
                onClick={() => setPick(m.key)}
                className={cn(
                  "ui flex w-full items-start gap-3 rounded-[22px] p-4 text-left transition-colors",
                  chosen === m.key ? "bg-ink text-on-primary" : "bg-surface-2 hover:bg-surface-3",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem] font-semibold">
                    {m.name}
                    {m.key === recommendedModel()?.key ? <span className="ml-2 text-[0.75rem] font-medium opacity-75">Suggested here</span> : null}
                  </span>
                  <span className="block text-[0.8125rem] opacity-80">{m.blurb}</span>
                </span>
                <span className="shrink-0 text-[0.8125rem] tabular-nums opacity-80">{gb(downloadGB(m))}</span>
              </button>
            ))}
            {s.supported === null && <p className="ui text-[0.8125rem] text-text-2">Checking this device…</p>}
          </div>
          {working ? (
            <div className="space-y-1.5" role="status">
              <ProgressBar value={s.progress} label={s.status === "downloading" ? "Downloading" : "Loading"} />
              <p className="ui text-[0.8125rem] text-text-2">
                {s.status === "downloading"
                  ? `Downloading once: ${gb(s.loadedBytes / 1e9)} of ${gb(s.totalBytes / 1e9)}. You can keep using Linkly; it picks up where it stopped if interrupted.`
                  : "Loading the model into memory…"}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={turnOn} disabled={!chosen || !models.length}>
                Download and turn on
              </Button>
              {free !== undefined && <span className="ui text-[0.8125rem] text-text-2">{gb(free)} free on this device</span>}
            </div>
          )}
          {s.status === "error" && s.error && (
            <p className="ui text-[0.875rem]" role="alert">
              {s.error}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
