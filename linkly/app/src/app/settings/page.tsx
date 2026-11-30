"use client";
import { apiUrl, APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Button, ButtonLink, Card, Input } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { ReadVoicePicker } from "@/components/ReadVoicePicker";
import { SpeechModelPicker } from "@/components/SpeechModelPicker";
import { ThemePicker } from "@/components/ThemePicker";
import { ScrollGuard } from "@/components/ScrollGuard";
import { LocalAiCard } from "@/components/LocalAiCard";
import { GeminiKeyCard } from "@/components/GeminiKeyCard";
import { popNow } from "@/components/PopQuiz";
import { geminiKey } from "@/lib/ai/key";
import { useLocalAi } from "@/lib/ai/local/engine";
import { localModel } from "@/lib/ai/local/models";
import { useLinkly } from "@/lib/store/StoreProvider";

const SECTIONS = [
  { id: "account", label: "Account" },
  { id: "gemini", label: "AI" },
  { id: "practice", label: "Practice" },
  { id: "appearance", label: "Appearance" },
  { id: "voice", label: "Voice" },
  { id: "reminders", label: "Reminders", web: true },
  { id: "scroll-guard", label: "Scroll guard" },
  { id: "data", label: "Your data" },
  { id: "about", label: "About" },
];

export default function SettingsPage() {
  const router = useRouter();
  const localAi = useLocalAi();
  const local = localAi.status === "ready" || localAi.modelKey ? localModel(localAi.modelKey) : undefined;
  const toast = useToast();
  const { mode, email, notebooks, profile, updateProfile, signOut, deleteAllData } = useLinkly();
  const guest = mode === "guest";
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [ai, setAi] = useState<{ mode: string; model: string | null } | null>(null);
  const [ownKey, setOwnKey] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads a per-device setting after mount
    setOwnKey(!!geminiKey());
    fetch(apiUrl("/api/ai/status"))
      .then((r) => r.json())
      .then(setAi)
      .catch(() => setAi(null));
  }, []);

  function exportData() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile, notebooks }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `linkly-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function wipe() {
    setDeleting(true);
    try {
      await deleteAllData();
      toast("All your data was deleted.", "good");
      // Full navigation: resetting the profile makes AppShell redirect to /onboarding, which would otherwise win over router.push.
      window.location.assign("/");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't delete your data. Try again.", "bad");
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <h1 className="mb-6 text-[2rem] sm:mb-8 sm:text-[2.75rem]">Settings</h1>
      <div className="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:items-start lg:gap-10">
      {/* Wide screens: jump to a section. */}
      <nav aria-label="Settings sections" className="ui sticky top-8 hidden flex-col gap-0.5 lg:flex">
        {SECTIONS.filter((x) => !(APP_BUILD && x.web)).map((x) => (
          <a key={x.id} href={`#${x.id}`} className="rounded-pill px-3 py-2 text-[0.875rem] font-semibold text-text-2 transition-colors hover:bg-surface hover:text-text">
            {x.label}
          </a>
        ))}
      </nav>
      <div className="max-w-2xl space-y-4 [&>section]:scroll-mt-6 [&>div]:scroll-mt-6">

        <Card className="space-y-3" id="account">
          <h2 className="text-[1.25rem]">Account</h2>
          {guest ? (
            <>
              <p className="text-text-2">
                {APP_BUILD ? "Your notebooks are saved on this phone. Export them below to keep a copy." : "You're using Linkly as a guest. Data lives only on this device."}
              </p>
              {!APP_BUILD && <ButtonLink href="/login">Sign in to sync</ButtonLink>}
            </>
          ) : (
            <>
              <p className="text-text-2">Signed in as <strong className="text-text">{email}</strong></p>
              <Button variant="secondary" onClick={() => signOut().then(() => router.push("/"))}>Sign out</Button>
            </>
          )}
        </Card>

        <GeminiKeyCard onChange={setOwnKey} />
        <LocalAiCard />

        <Card className="space-y-4" id="practice">
          <h2 className="text-[1.25rem]">Practice</h2>
          <div>
            <h3 id="pop-label" className="text-[1.0625rem]">
              Pop quiz
            </h3>
            <p className="mt-1 text-text-2">A question from your notes pops up while you use Linkly. Choose or type the answer; it counts as a review.</p>
            <div role="radiogroup" aria-labelledby="pop-label" className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  ["off", "Off"],
                  ["some", "Every few minutes"],
                  ["often", "Often"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={(profile.popQuiz ?? "some") === id}
                  onClick={() => updateProfile((p) => ({ ...p, popQuiz: id }))}
                  className={`ui h-10 rounded-pill px-4 text-[0.875rem] font-medium transition-colors ${(profile.popQuiz ?? "some") === id ? "bg-ink text-on-primary" : "bg-surface-2 text-text-2 hover:text-text"}`}
                >
                  {label}
                </button>
              ))}
              <button type="button" onClick={popNow} className="ui h-10 rounded-pill px-4 text-[0.875rem] font-medium text-text-2 underline underline-offset-4 hover:text-text">
                Try one now
              </button>
            </div>
          </div>
          <label className="ui flex cursor-pointer items-center gap-2 text-[0.9375rem]">
            <input type="checkbox" className="size-4 accent-[var(--ink)]" checked={profile.effects ?? true} onChange={(e) => updateProfile((p) => ({ ...p, effects: e.target.checked }))} />
            Sounds and vibration when you answer
          </label>
        </Card>

        <Card className="space-y-3" id="appearance">
          <h2 className="text-[1.25rem]">Appearance</h2>
          <ThemePicker />
        </Card>
        <Card className="space-y-3" id="voice">
          <h2 className="text-[1.25rem]">Voice</h2>
          <h3 className="text-[1.0625rem]">Dictation</h3>
          <p className="text-text-2">Dictation turns your speech into text. By default it runs on this device: nothing you say is uploaded. The speech model downloads once (or now, below), then works offline.</p>
          <div role="radiogroup" aria-label="Dictation engine" className="flex flex-wrap gap-2">
            {([["whisper", "On this device"], ["browser", "Browser's built-in"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={(profile.dictation ?? "whisper") === id}
                onClick={() => updateProfile((p) => ({ ...p, dictation: id }))}
                className={`ui h-10 rounded-pill px-4 text-[0.875rem] font-medium transition-colors ${(profile.dictation ?? "whisper") === id ? "bg-ink text-on-primary" : "bg-surface-2 text-text-2 hover:text-text"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {(profile.dictation ?? "whisper") === "whisper" && <SpeechModelPicker />}
          <h3 className="pt-2 text-[1.0625rem]">Reading aloud</h3>
          <ReadVoicePicker />
          <label className="ui flex cursor-pointer items-center gap-2 text-[0.875rem]">
            <input type="checkbox" className="size-3.5 accent-[var(--ink)]" checked={profile.speakReplies ?? true} onChange={(e) => updateProfile((p) => ({ ...p, speakReplies: e.target.checked }))} />
            Read the tutor&apos;s replies aloud in conversations
          </label>
        </Card>

        {!APP_BUILD && (
        <Card className="space-y-3" id="reminders">
          <h2 className="text-[1.25rem]">Study reminders</h2>
          <div className="flex items-center justify-between gap-4">
            <span id="nudge-label" className="text-text">Email me when reviews are due (at most once a day)</span>
            <button
              type="button"
              role="switch"
              aria-checked={profile.emailNudges}
              aria-labelledby="nudge-label"
              disabled={guest}
              onClick={() => updateProfile((p) => ({ ...p, emailNudges: !p.emailNudges }))}
              className={`relative h-7 w-12 shrink-0 rounded-pill transition-colors disabled:opacity-50 ${profile.emailNudges ? "bg-ink" : "bg-surface-3"}`}
            >
              <span className={`absolute left-1 top-1 size-5 rounded-pill bg-surface transition-transform ${profile.emailNudges ? "translate-x-5" : ""}`} />
            </button>
          </div>
          {guest && <p className="text-sm text-muted">Sign in to get email reminders.</p>}
        </Card>
        )}

        <ScrollGuard />

        <Card className="space-y-3" id="data">
          <h2 className="text-[1.25rem]">Your data</h2>
          <p className="text-text-2">
            {guest ? "Everything is stored on this device." : "Deleting removes your account and everything in it permanently."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={exportData}>Export everything (JSON)</Button>
            <Button variant="danger" onClick={() => setConfirming(true)}>Delete all my data</Button>
          </div>
          {confirming && (
            <div role="alertdialog" aria-labelledby="del-title" className="space-y-3 rounded-2xl border border-dashed border-ink p-4">
              <h3 id="del-title" className="font-bold">Delete everything?</h3>
              <p className="text-sm text-text">
                This removes all notebooks, diagrams and progress{guest ? " from this device" : " and permanently deletes your account"}. It can&apos;t be undone. Type DELETE to confirm.
              </p>
              <Input aria-label="Type DELETE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" autoComplete="off" />
              <div className="flex gap-2">
                <Button variant="danger" disabled={typed !== "DELETE" || deleting} onClick={wipe}>{deleting ? "Deleting…" : "Delete forever"}</Button>
                <Button variant="ghost" disabled={deleting} onClick={() => { setConfirming(false); setTyped(""); }}>Cancel</Button>
              </div>
            </div>
          )}
        </Card>

        <Card className="space-y-3" id="privacy">
          <h2 className="text-[1.25rem]">Privacy promises</h2>
          <ul className="list-disc space-y-1 pl-5 text-text-2">
            <li>Your notes are private by default.</li>
            <li>We never sell your data.</li>
            <li>We don&apos;t train AI on your notes.</li>
            <li>Export or delete everything, anytime.</li>
          </ul>
          <p className="text-sm">
            <Link href="/privacy" className="underline">Privacy Policy</Link> · <Link href="/terms" className="underline">Terms</Link>
          </p>
        </Card>

        <Card className="space-y-1" id="about">
          <h2 className="text-[1.25rem]">About</h2>
          <p className="text-text-2">Linkly beta · 18+ only</p>
          {ai && (
            <p className="text-sm text-text-2" data-testid="ai-status">
              Tutor AI:{" "}
              <strong className="text-text">
                {ownKey
                  ? "Google Gemini (your key)"
                  : local
                  ? `On this device (${local.name})`
                  : ai.mode === "ollama"
                    ? `Local (Ollama · ${ai.model})`
                    : ai.mode === "gemini"
                      ? `Google (${ai.model})`
                      : "Demo mode (simple word matching). Turn on the free AI above for real answers."}
              </strong>
            </p>
          )}
        </Card>
      </div>
      </div>
    </AppShell>
  );
}
