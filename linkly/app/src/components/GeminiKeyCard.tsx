"use client";
import { useEffect, useState } from "react";
import { Check, KeyRound } from "lucide-react";
import { Button, Card, IconTile, Spinner } from "@/components/ui";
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
    <Card className="space-y-4" id="gemini">
      <div className="flex items-center gap-3">
        <IconTile className="!bg-hl-yellow !text-ink">
          <KeyRound strokeWidth={1.75} />
        </IconTile>
        <div>
          <h2 className="text-[1.25rem]">Best notes: Google Gemini</h2>
          <p className="ui text-[0.8125rem] text-text-2">Free with your own key. No download, works on any phone or laptop.</p>
        </div>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui flex h-10 items-center gap-1.5 text-[0.875rem] font-semibold" data-testid="gemini-on">
            <Check className="size-4 text-good" aria-hidden /> On, with your key ending {saved.slice(-4)}
          </span>
          <Button size="sm" variant="ghost" onClick={remove}>
            Remove key
          </Button>
        </div>
      ) : (
        <>
          <ol className="ui list-decimal space-y-1 pl-5 text-[0.9375rem] text-text-2">
            <li>
              Open{" "}
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-medium text-text underline underline-offset-4">
                aistudio.google.com/apikey
              </a>{" "}
              and sign in with a Google account.
            </li>
            <li>Choose “Create API key” and copy it.</li>
            <li>Paste it here.</li>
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
              placeholder="Paste your key"
              className="ui h-10 min-w-0 flex-1 rounded-pill border border-transparent bg-surface-2 px-5 text-base placeholder:text-muted focus:border-ink focus:outline-none"
            />
            <Button type="submit" disabled={!draft.trim() || busy}>
              {busy ? <Spinner /> : null} {busy ? "Checking…" : "Turn on"}
            </Button>
          </form>
          {error && (
            <p className="ui text-[0.875rem] text-bad" role="alert">
              {error}
            </p>
          )}
        </>
      )}
      <p className="ui text-[0.8125rem] text-text-2">
        The key is kept on this device only. When the AI works on your notes, recordings or photos, they go straight from this device to Google, not through Linkly. On Google&apos;s free tier, Google may use what is sent to improve its products, so don&apos;t use it for
        private material; the on-device AI below keeps everything here.
      </p>
    </Card>
  );
}
