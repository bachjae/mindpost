"use client";
import { apiUrl, APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, Database, Download, Info, Palette, Shield, Sliders, Trash2, User, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button, ButtonLink, Card, IconTile, Input } from "@/components/ui";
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
import { cn } from "@/lib/util";

const SECTIONS = [
  { id: "account", label: "Account" },
  { id: "gemini", label: "AI Models" },
  { id: "practice", label: "Practice" },
  { id: "appearance", label: "Appearance" },
  { id: "voice", label: "Voice" },
  { id: "reminders", label: "Reminders", web: true },
  { id: "scroll-guard", label: "Scroll guard" },
  { id: "data", label: "Your data" },
  { id: "about", label: "About" },
];

function radioPillClass(active: boolean) {
  return cn(
    "ui h-9 rounded-xl border px-3.5 text-[0.8125rem] font-medium transition-all",
    active
      ? "border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] bg-accent-soft font-semibold text-accent shadow-[inset_0_1px_0_var(--border-glow)]"
      : "border-border bg-surface-2/80 text-text-2 hover:border-border-strong hover:text-text",
  );
}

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
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full navigation prevents AppShell onboarding redirect race
      window.location.assign("/");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't delete your data. Try again.", "bad");
      setDeleting(false);
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
        <div>
          <p className="mono text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">Workspace Preferences</p>
          <h1 className="mt-1 text-[1.875rem] tracking-[-0.035em] sm:text-[2.375rem]">Settings</h1>
        </div>
        <span className="mono rounded-full border border-border bg-surface px-2.5 py-1 text-[0.75rem] text-text-2">
          {guest ? "Local device" : "Cloud synced"}
        </span>
      </div>

      <div className="lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        {/* Wide screens: jump to a section */}
        <nav aria-label="Settings sections" className="ui sticky top-8 hidden flex-col gap-0.5 border-l border-border pl-2 lg:flex">
          {SECTIONS.filter((x) => !(APP_BUILD && x.web)).map((x) => (
            <a
              key={x.id}
              href={`#${x.id}`}
              className="rounded-lg px-3 py-1.5 text-[0.8125rem] font-medium text-text-2 transition-colors hover:bg-surface hover:text-text"
            >
              {x.label}
            </a>
          ))}
        </nav>

        <div className="min-w-0 max-w-2xl space-y-4 [&>div]:scroll-mt-6 [&>section]:scroll-mt-6">
          {/* Account */}
          <Card className="space-y-4" id="account">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconTile>
                  <User strokeWidth={1.8} aria-hidden />
                </IconTile>
                <div>
                  <h2 className="text-[1.125rem]">Account</h2>
                  <p className="ui text-[0.8125rem] text-text-2">{guest ? "Guest session" : "Cloud sync active"}</p>
                </div>
              </div>
              <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] font-medium text-text-2">
                {guest ? "LOCAL" : "SYNCED"}
              </span>
            </div>

            {guest ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 p-3.5">
                <p className="min-w-0 flex-1 text-[0.875rem] text-text-2">
                  {APP_BUILD
                    ? "Your notebooks are saved on this phone. Export them below to keep a copy."
                    : "You're using Linkly as a guest. Data lives privately on this device."}
                </p>
                {!APP_BUILD && (
                  <ButtonLink href="/login" variant="accent" size="sm" className="shrink-0 rounded-lg">
                    Sign in to sync
                  </ButtonLink>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 p-3.5">
                <p className="min-w-0 truncate text-[0.875rem] text-text-2">
                  Signed in as <strong className="font-semibold text-text">{email}</strong>
                </p>
                <Button variant="secondary" size="sm" onClick={() => signOut().then(() => router.push("/"))}>
                  Sign out
                </Button>
              </div>
            )}
          </Card>

          {/* AI Configuration */}
          <GeminiKeyCard onChange={setOwnKey} />
          <LocalAiCard />

          {/* Practice */}
          <Card className="space-y-4" id="practice">
            <div className="flex items-center gap-3">
              <IconTile>
                <Sliders strokeWidth={1.8} aria-hidden />
              </IconTile>
              <div>
                <h2 className="text-[1.125rem]">Practice</h2>
                <p className="ui text-[0.8125rem] text-text-2">Ambient recall cadence and session feedback</p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-surface-2/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="pop-label" className="text-[0.9375rem] font-semibold">
                  Pop quiz
                </h3>
                <button
                  type="button"
                  onClick={popNow}
                  className="ui text-[0.8125rem] font-medium text-accent underline underline-offset-4 transition-colors hover:brightness-110"
                >
                  Try one now
                </button>
              </div>
              <p className="mt-1 text-[0.84375rem] text-text-2">
                A question from your notes pops up while you use Linkly. Choose or type the answer; it counts as a review.
              </p>
              <div role="radiogroup" aria-labelledby="pop-label" className="mt-3.5 flex flex-wrap gap-2">
                {(
                  [
                    ["off", "Off"],
                    ["some", "Every few minutes"],
                    ["often", "Often"],
                  ] as const
                ).map(([id, label]) => {
                  const active = (profile.popQuiz ?? "some") === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateProfile((p) => ({ ...p, popQuiz: id }))}
                      className={radioPillClass(active)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="ui flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-2/40 px-3.5 py-3 text-[0.875rem] text-text transition-colors hover:bg-surface-2/70">
              <input
                type="checkbox"
                className="size-4 shrink-0 rounded accent-[var(--accent)]"
                checked={profile.effects ?? true}
                onChange={(e) => updateProfile((p) => ({ ...p, effects: e.target.checked }))}
              />
              <span>Sounds and vibration when you answer</span>
            </label>
          </Card>

          {/* Appearance */}
          <Card className="space-y-4" id="appearance">
            <div className="flex items-center gap-3">
              <IconTile>
                <Palette strokeWidth={1.8} aria-hidden />
              </IconTile>
              <div>
                <h2 className="text-[1.125rem]">Appearance</h2>
                <p className="ui text-[0.8125rem] text-text-2">Switch between Obsidian Dark, Crisp Pearl Light, or system polarity</p>
              </div>
            </div>
            <ThemePicker />
          </Card>

          {/* Voice */}
          <Card className="space-y-4" id="voice">
            <div className="flex items-center gap-3">
              <IconTile>
                <Volume2 strokeWidth={1.8} aria-hidden />
              </IconTile>
              <div>
                <h2 className="text-[1.125rem]">Voice</h2>
                <p className="ui text-[0.8125rem] text-text-2">Speech-to-text dictation and neural reading voice</p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-surface-2/45 p-4">
              <div>
                <h3 className="text-[0.9375rem] font-semibold">Dictation</h3>
                <p className="mt-1 text-[0.84375rem] text-text-2">
                  Dictation turns your speech into text. By default it runs on this device: nothing you say is uploaded. The speech model downloads once, then works offline.
                </p>
              </div>
              <div role="radiogroup" aria-label="Dictation engine" className="flex flex-wrap gap-2">
                {(
                  [
                    ["whisper", "On this device"],
                    ["browser", "Browser's built-in"],
                  ] as const
                ).map(([id, label]) => {
                  const active = (profile.dictation ?? "whisper") === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => updateProfile((p) => ({ ...p, dictation: id }))}
                      className={radioPillClass(active)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {(profile.dictation ?? "whisper") === "whisper" && <SpeechModelPicker />}
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-surface-2/45 p-4">
              <h3 className="text-[0.9375rem] font-semibold">Reading aloud</h3>
              <ReadVoicePicker />
              <label className="ui flex cursor-pointer items-center gap-2.5 border-t border-border pt-3 text-[0.84375rem] text-text">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 rounded accent-[var(--accent)]"
                  checked={profile.speakReplies ?? true}
                  onChange={(e) => updateProfile((p) => ({ ...p, speakReplies: e.target.checked }))}
                />
                <span>Read the tutor&apos;s replies aloud in conversations</span>
              </label>
            </div>
          </Card>

          {/* Study Reminders */}
          {!APP_BUILD && (
            <Card className="space-y-3.5" id="reminders">
              <div className="flex items-center gap-3">
                <IconTile>
                  <Bell strokeWidth={1.8} aria-hidden />
                </IconTile>
                <div>
                  <h2 className="text-[1.125rem]">Study reminders</h2>
                  <p className="ui text-[0.8125rem] text-text-2">Daily digest when spaced repetition cards come due</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/50 p-3.5">
                <span id="nudge-label" className="text-[0.875rem] text-text">
                  Email me when reviews are due (at most once a day)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={profile.emailNudges}
                  aria-labelledby="nudge-label"
                  disabled={guest}
                  onClick={() => updateProfile((p) => ({ ...p, emailNudges: !p.emailNudges }))}
                  className={cn(
                    "relative h-6.5 w-11.5 shrink-0 rounded-full border transition-colors disabled:opacity-45",
                    profile.emailNudges ? "border-accent bg-accent" : "border-border-strong bg-surface-3",
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-xs transition-transform",
                      profile.emailNudges && "translate-x-5",
                    )}
                  />
                </button>
              </div>
              {guest && <p className="ui text-[0.8125rem] text-muted">Sign in to get email reminders.</p>}
            </Card>
          )}

          <ScrollGuard />

          {/* Your Data */}
          <Card className="space-y-4" id="data">
            <div className="flex items-center gap-3">
              <IconTile>
                <Database strokeWidth={1.8} aria-hidden />
              </IconTile>
              <div>
                <h2 className="text-[1.125rem]">Your data</h2>
                <p className="ui text-[0.8125rem] text-text-2">
                  {guest ? "Everything is stored on this device." : "Deleting removes your account and everything in it permanently."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" size="sm" onClick={exportData} className="rounded-xl">
                <Download className="size-4" strokeWidth={1.85} aria-hidden />
                Export everything (JSON)
              </Button>
              <Button variant="danger" size="sm" onClick={() => setConfirming(true)} className="rounded-xl">
                <Trash2 className="size-4" strokeWidth={1.85} aria-hidden />
                Delete all my data
              </Button>
            </div>

            {confirming && (
              <div role="alertdialog" aria-labelledby="del-title" className="space-y-3 rounded-xl border border-bad/40 bg-bad-soft/40 p-4">
                <h3 id="del-title" className="text-[0.9375rem] font-bold text-text">
                  Delete everything?
                </h3>
                <p className="text-[0.84375rem] text-text-2">
                  This removes all notebooks, diagrams and progress{guest ? " from this device" : " and permanently deletes your account"}. It can&apos;t be undone. Type{" "}
                  <code className="mono font-semibold text-text">DELETE</code> to confirm.
                </p>
                <Input
                  aria-label="Type DELETE to confirm"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                  className="mono rounded-xl"
                />
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" size="sm" disabled={typed !== "DELETE" || deleting} onClick={wipe}>
                    {deleting ? "Deleting…" : "Delete forever"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deleting}
                    onClick={() => {
                      setConfirming(false);
                      setTyped("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Privacy Promises */}
          <Card className="space-y-3.5" id="privacy">
            <div className="flex items-center gap-3">
              <IconTile>
                <Shield strokeWidth={1.8} aria-hidden />
              </IconTile>
              <div>
                <h2 className="text-[1.125rem]">Privacy promises</h2>
                <p className="ui text-[0.8125rem] text-text-2">Built local-first with zero ad tracking</p>
              </div>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {[
                "Your notes are private by default.",
                "We never sell your data.",
                "We don't train AI on your notes.",
                "Export or delete everything, anytime.",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/45 px-3 py-2 text-[0.8125rem] text-text-2">
                  <Check className="size-3.5 shrink-0 text-good" strokeWidth={2.25} aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="ui text-[0.8125rem] text-muted">
              <Link href="/privacy" className="text-text-2 underline underline-offset-3 hover:text-text">
                Privacy Policy
              </Link>{" "}
              ·{" "}
              <Link href="/terms" className="text-text-2 underline underline-offset-3 hover:text-text">
                Terms
              </Link>
            </p>
          </Card>

          {/* About */}
          <Card className="space-y-2.5" id="about">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconTile>
                  <Info strokeWidth={1.8} aria-hidden />
                </IconTile>
                <div>
                  <h2 className="text-[1.125rem]">About</h2>
                  <p className="ui text-[0.8125rem] text-text-2">Linkly beta · 18+ only</p>
                </div>
              </div>
              <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] text-muted">
                v0.1-beta
              </span>
            </div>
            {ai && (
              <p className="rounded-xl border border-border bg-surface-2/50 px-3.5 py-2.5 text-[0.8125rem] text-text-2" data-testid="ai-status">
                Tutor AI:{" "}
                <strong className="font-semibold text-text">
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
