"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { pillButton, SettingGroup } from "@/components/SettingRow";
import { Button, Spinner } from "@/components/ui";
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
    <SettingGroup id="gemini" title="Google Gemini" note="Writes the best notes, and reads YouTube links. Free with your own key.">
      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-3 py-5">
          <span className="flex items-center gap-2 font-medium" data-testid="gemini-on">
            <Check className="size-4 shrink-0 text-good" strokeWidth={2.25} aria-hidden />
            On, with your key ending {saved.slice(-4)}
          </span>
          <button type="button" onClick={remove} className={pillButton}>
            Remove key
          </button>
        </div>
      ) : (
        <div className="py-5">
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
              className="h-12 w-full min-w-0 rounded-full bg-[var(--track)] px-5 text-[0.9375rem] text-text placeholder:text-muted sm:flex-1"
            />
            <Button type="submit" disabled={!draft.trim() || busy} className="h-12 shrink-0 rounded-full px-7">
              {busy ? <Spinner /> : null} {busy ? "Checking…" : "Turn on"}
            </Button>
          </form>
          {error && (
            <p className="mt-3 text-[0.9375rem] text-bad" role="alert">
              {error}
            </p>
          )}
          <p className="mt-3 text-[0.9375rem] text-text-2">
            No key yet?{" "}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
              Make one at Google AI Studio
            </a>
            , then copy it here.
          </p>
        </div>
      )}
      <p className="py-4 text-[0.8125rem] leading-relaxed text-muted">
        Your key stays on this device and requests go straight to Google. On its free tier, Google may use what you send to improve its models.
      </p>
    </SettingGroup>
  );
}
