"use client";
// Set up the free on-device AI: pick a model, download it once, and Lin runs inside the browser.
import { useEffect, useState } from "react";
import { Check, Cpu, Download, TriangleAlert, Wifi } from "lucide-react";
import { Lin } from "./Lin";
import { Button, ProgressBar, Spinner } from "./ui";
import { useToast } from "./Toast";
import { availableModels, checkDevice, downloadGB, freeSpaceGB, localAiEnabled, recommendedModel, removeLocalAi, startLocalAi, useLocalAi } from "@/lib/ai/local/engine";
import { localModel } from "@/lib/ai/local/models";
import { cn } from "@/lib/util";

function gb(bytes: number) {
  return (bytes / 1e9).toFixed(1);
}

export type AiKind = "device" | "server" | "demo" | "unknown";

/** Which AI answers right now: the on-device model, a server model, or the simple demo matcher. */
export function useAiKind(): { kind: AiKind; label: string } {
  const local = useLocalAi();
  const [server, setServer] = useState<{ mode: string; model: string | null } | null>(null);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    void checkDevice();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read a browser setting after mount
    setEnabled(localAiEnabled());
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then(setServer)
      .catch(() => setServer(null));
  }, []);
  if (local.status === "ready" || (enabled && local.status !== "off" && local.status !== "error") || (enabled && local.status === "off")) {
    return { kind: "device", label: `On this device (${localModel(local.modelKey)?.name ?? "Gemma 4"})` };
  }
  if (!server) return { kind: "unknown", label: "Checking…" };
  if (server.mode === "ollama") return { kind: "server", label: `Local (Ollama · ${server.model})` };
  if (server.mode === "gemini") return { kind: "server", label: `Google (${server.model})` };
  return { kind: "demo", label: "Basic mode (no AI model yet)" };
}

/** Starts loading an already-downloaded model in the background, so Lin is ready when needed. */
export function LocalAiBoot() {
  useEffect(() => {
    const t = setTimeout(() => {
      void checkDevice().then(() => {
        if (localAiEnabled()) void startLocalAi().catch(() => {});
      });
    }, 1200);
    return () => clearTimeout(t);
  }, []);
  return null;
}

/**
 * The setup card. `compact` is the short version shown on Home and New notebook;
 * the full version (with the model choice and Remove) lives in Settings.
 */
export function LocalAiSetup({ compact = false, className, onReady }: { compact?: boolean; className?: string; onReady?: () => void }) {
  const ai = useLocalAi();
  const toast = useToast();
  const [choice, setChoice] = useState<string | null>(null);
  const [free, setFree] = useState<number | undefined>(undefined);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    void checkDevice().then(() => {
      setChoice((c) => c ?? recommendedModel()?.key ?? null);
    });
    void freeSpaceGB().then(setFree);
  }, []);

  if (ai.supported === null) {
    return (
      <div className={cn("flex items-center gap-3 rounded-3xl border-2 border-border p-4 font-bold text-text-2", className)}>
        <Spinner /> Checking this device…
      </div>
    );
  }

  const models = availableModels();
  const picked = localModel(ai.modelKey) ?? localModel(choice) ?? models[0];
  const start = (key?: string) => {
    void startLocalAi(key)
      .then(() => {
        toast("Lin's brain is ready. It runs right on this device.", "good");
        onReady?.();
      })
      .catch((e: unknown) => toast(e instanceof Error ? e.message : "Couldn't start the AI.", "bad"));
  };

  if (!ai.supported || !picked) {
    if (compact) return null;
    return (
      <div className={cn("flex items-start gap-3 rounded-3xl bg-amber-soft p-4 text-[0.9375rem] font-bold", className)}>
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
        <p>{ai.unsupportedReason ?? "This device can't run the on-device AI."}</p>
      </div>
    );
  }

  if (ai.status === "ready") {
    if (compact) return null;
    return (
      <div className={cn("space-y-3", className)}>
        <p className="flex items-center gap-2 font-extrabold text-green">
          <Check className="size-5" strokeWidth={3} aria-hidden /> On: {picked.name}
        </p>
        <p className="text-text-2">Lin thinks on this device. Your notes and answers are not sent to an AI company.</p>
        <Button
          variant="secondary"
          disabled={removing}
          onClick={() => {
            setRemoving(true);
            void removeLocalAi()
              .then(() => toast("Removed the AI model from this device.", "good"))
              .finally(() => setRemoving(false));
          }}
        >
          {removing ? "Removing…" : `Remove (frees ${downloadGB(picked)} GB)`}
        </Button>
      </div>
    );
  }

  if (ai.status === "downloading" || ai.status === "loading") {
    const first = ai.status === "downloading";
    return (
      <div className={cn("rounded-3xl border-2 border-border bg-surface p-4", className)} role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <Lin size={48} mood="thinking" />
          <div className="min-w-0 flex-1">
            <p className="font-black">{first ? "Downloading Lin's brain…" : "Waking up Lin's brain…"}</p>
            <p className="text-sm font-bold text-text-2">
              {first
                ? ai.totalBytes
                  ? `${gb(ai.loadedBytes)} of ${gb(ai.totalBytes)} GB · keep this tab open`
                  : "Starting… keep this tab open"
                : "A few seconds. Already on this device, nothing to download."}
            </p>
          </div>
        </div>
        <ProgressBar className="mt-3" value={ai.progress} label={first ? "Download progress" : "Loading progress"} />
      </div>
    );
  }

  const tight = free !== undefined && free < downloadGB(picked) + 0.5;
  return (
    <div className={cn("rounded-3xl border-2 border-[color-mix(in_srgb,var(--lin)_45%,var(--surface))] bg-[color-mix(in_srgb,var(--lin)_10%,var(--surface))] p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <Lin size={56} mood="teach" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl">Give Lin a real brain</h2>
          <p className="mt-1 text-[0.9375rem] font-semibold text-text-2">
            Free. No account, no key. A Gemma AI model downloads once and then runs on this device, so your notes stay private and it works offline.
          </p>
        </div>
      </div>
      {ai.status === "error" && ai.error && (
        <p role="alert" className="mt-3 rounded-2xl bg-coral-soft p-3 text-sm font-bold text-coral">
          {ai.error}
        </p>
      )}
      {!compact && models.length > 1 && (
        <div role="radiogroup" aria-label="AI model" className="mt-4 grid gap-2 sm:grid-cols-2">
          {models.map((m) => {
            const on = picked.key === m.key;
            return (
              <button
                key={m.key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setChoice(m.key)}
                className={cn("rounded-2xl border-2 p-3 text-left transition-colors", on ? "border-primary bg-primary-soft" : "border-border bg-surface hover:border-border-strong")}
              >
                <span className="flex items-center gap-2 font-black">
                  {m.name}
                  {recommendedModel()?.key === m.key && <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-extrabold text-primary-text">Best for this device</span>}
                </span>
                <span className="mt-0.5 block text-sm font-bold text-text-2">
                  {downloadGB(m)} GB · {m.blurb}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button onClick={() => start(picked.key)}>
          <Download className="size-5" strokeWidth={2.8} aria-hidden />
          {ai.status === "error" ? "Try again" : `Download (${downloadGB(picked)} GB)`}
        </Button>
        <span className="flex items-center gap-1.5 text-sm font-bold text-text-2">
          <Wifi className="size-4" aria-hidden /> One time. Use Wi-Fi.
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold text-text-2">
          <Cpu className="size-4" aria-hidden /> Needs about {picked.needsRamGB} GB of memory.
        </span>
      </div>
      {tight && (
        <p className="mt-3 text-sm font-bold text-amber">
          This device has about {Math.max(0, free!).toFixed(1)} GB free for websites, which may not be enough. Free up some space first.
        </p>
      )}
    </div>
  );
}
