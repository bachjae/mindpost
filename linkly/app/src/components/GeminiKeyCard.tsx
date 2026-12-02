"use client";
import { useEffect, useState } from "react";
import { Check, ExternalLink, KeyRound } from "lucide-react";
import { Button, Card, Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { AiError, callAi } from "@/lib/ai/client";
import { geminiKey, looksLikeKey, setGeminiKey } from "@/lib/ai/key";

/**
 * Settings: use Google's Gemini with the student's own free key. It writes much better notes, cards and
 * questions than a model small enough to run on a phone, and needs no download.
 */
export function GeminiKeyCard({ onChange }: { onChange?: (on: boolean) => void }) {
  const toast = useToast();
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a per-device setting after mount
    setSaved(geminiKey());
  }, []);

  const save = async () => {
    const key = draft.trim();
    setError(null);
    if (!looksLikeKey(key)) return setError("That doesn't look like a Gemini key. It is one long run of letters and numbers, usually starting with AIza.");
    setBusy(true);
    setGeminiKey(key);
    try {
      // One small request, to find out now whether Google accepts the key.
      await callAi("summary", { notes: "Evaporation: heat turns liquid water into vapour. Condensation: vapour cools into droplets that form clouds.", title: "Water cycle" });
      setSaved(key);
      setDraft("");
      onChange?.(true);
      toast("Gemini is on. Notes, cards and questions are now written by it.", "good");
    } catch (e) {
      // A refused key isn't kept; a busy or offline moment is no reason to throw a good key away.
      if (e instanceof AiError && e.status === 401) {
        setGeminiKey(null);
        setError(e.message);
      } else {
        setSaved(key);
        setDraft("");
        onChange?.(true);
        toast("Saved. Gemini couldn't be reached just now; it will be used from the next request.");
      }
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    setGeminiKey(null);
    setSaved(null);
    onChange?.(false);
    toast("Key removed from this device.");
  };

  return (
    <Card
      className="space-y-4"
      id="gemini"
      style={{
        backgroundImage: "radial-gradient(110% 80% at 100% 0%, var(--accent-soft), transparent 65%)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span data-hue="5" className="emblem-hue flex size-9 shrink-0 items-center justify-center rounded-lg">
            <KeyRound className="size-4" strokeWidth={1.85} aria-hidden />
          </span>
          <div>
            <h2 className="text-[1.125rem]">Best notes: Google Gemini</h2>
            <p className="ui text-[0.8125rem] text-text-2">Free with your own key. Zero download, works on any device.</p>
          </div>
        </div>
        <span className="mono shrink-0 rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] font-medium text-text-2">
          BYOK
        </span>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color-mix(in_srgb,var(--good)_30%,var(--border))] bg-good-soft/50 px-3.5 py-2.5">
          <span className="ui flex items-center gap-2 text-[0.875rem] font-semibold text-text" data-testid="gemini-on">
            <Check className="size-4 shrink-0 text-good" strokeWidth={2.25} aria-hidden />
            <span>
              On, with your key ending <code className="mono">{saved.slice(-4)}</code>
            </span>
          </span>
          <Button size="sm" variant="ghost" onClick={remove} className="rounded-lg">
            Remove key
          </Button>
        </div>
      ) : (
        <>
          <ol className="ui space-y-1.5 rounded-xl border border-border bg-surface-2/50 p-3.5 text-[0.84375rem] text-text-2">
            <li className="flex items-baseline gap-2">
              <span className="mono text-[0.75rem] font-semibold text-accent">01</span>
              <span>
                Open{" "}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-text underline underline-offset-3 hover:text-accent"
                >
                  aistudio.google.com/apikey
                  <ExternalLink className="size-3" aria-hidden />
                </a>{" "}
                and sign in with Google.
              </span>
            </li>
            <li className="flex items-baseline gap-2">
              <span className="mono text-[0.75rem] font-semibold text-accent">02</span>
              <span>Choose &ldquo;Create API key&rdquo; and copy it.</span>
            </li>
            <li className="flex items-baseline gap-2">
              <span className="mono text-[0.75rem] font-semibold text-accent">03</span>
              <span>Paste it below to connect directly from your browser.</span>
            </li>
          </ol>

          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <input
              type="password"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-label="Gemini API key"
              placeholder="AIza..."
              className="mono h-10 w-full min-w-0 shrink-0 sm:w-auto sm:flex-1 sm:shrink rounded-xl border border-border bg-surface-2 px-3.5 text-[0.875rem] text-text placeholder:text-muted transition-colors focus:border-accent focus:outline-none"
            />
            <Button
              type="submit"
              variant="accent"
              disabled={!draft.trim() || busy}
              className="h-10 shrink-0 rounded-xl"
            >
              {busy ? <Spinner /> : null} {busy ? "Checking…" : "Turn on"}
            </Button>
          </form>

          {error && (
            <p className="ui rounded-xl border border-bad/30 bg-bad-soft px-3.5 py-2.5 text-[0.8125rem] text-bad" role="alert">
              {error}
            </p>
          )}
        </>
      )}

      <p className="ui text-[0.75rem] leading-relaxed text-muted">
        Stored locally on this device only. Requests go directly from your browser to Google (never through Linkly). On Google&apos;s free tier, Google may use submitted text to improve its models — use the on-device AI below for strictly private material.
      </p>
    </Card>
  );
}
