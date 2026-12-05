"use client";
import { apiUrl, APP_BUILD } from "@/lib/api";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { NoteAction, pillButton, Segmented, SettingGroup, SettingRow, Switch } from "@/components/SettingRow";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { ReadVoicePicker } from "@/components/ReadVoicePicker";
import { SpeechModelPicker } from "@/components/SpeechModelPicker";
import { ThemePicker } from "@/components/ThemePicker";
import { ScrollGuard } from "@/components/ScrollGuard";
import { EarnSettingsCard } from "@/components/EarnSettings";
import { LocalAiCard } from "@/components/LocalAiCard";
import { GeminiKeyCard } from "@/components/GeminiKeyCard";
import { popNow } from "@/components/PopQuiz";
import { geminiKey } from "@/lib/ai/key";
import { useLocalAi } from "@/lib/ai/local/engine";
import { localModel } from "@/lib/ai/local/models";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

const LEVEL_NOTE = {
  simple: "Everyday words, about ages 11 to 13.",
  standard: "High school and college.",
  advanced: "Precise terms, senior or graduate.",
} as const;

type Tab = "general" | "ai" | "voice" | "scroll-guard" | "data";
const TABS: { id: Tab; label: string; icon: Icon3DName }[] = [
  { id: "general", label: "General", icon: "gear" },
  { id: "ai", label: "AI", icon: "spark" },
  { id: "voice", label: "Voice", icon: "speaker" },
  { id: "scroll-guard", label: "Scrolling", icon: "shield" },
  { id: "data", label: "Your data", icon: "lock" },
];
/** Links from elsewhere in the app name a setting; this is the page it's on. */
const ON: Record<string, Tab> = { gemini: "ai", "local-ai": "ai", account: "general", practice: "general", appearance: "general", reminders: "general", privacy: "data", about: "data" };
const tabOf = (hash: string): Tab => {
  const id = hash.replace(/^#/, "");
  return TABS.find((t) => t.id === id)?.id ?? ON[id] ?? "general";
};

const hashNow = () => window.location.hash.replace(/^#/, "");
const onHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export default function SettingsPage() {
  const router = useRouter();
  const localAi = useLocalAi();
  const local = localAi.status === "ready" || localAi.modelKey ? localModel(localAi.modelKey) : undefined;
  const toast = useToast();
  const { mode, email, notebooks, profile, updateProfile, signOut, deleteAllData } = useLinkly();
  const guest = mode === "guest";
  // The address says which page of settings is open, so links and Back work.
  const hash = useSyncExternalStore(onHash, hashNow, () => "");
  const tab = tabOf(hash);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [ai, setAi] = useState<{ mode: string; model: string | null } | null>(null);
  const [ownKey, setOwnKey] = useState(false);
  // Phones show one AI at a time: the one the address names, else the one in use, until another is picked.
  const [unfolded, setUnfolded] = useState<{ hash: string; id: string | null } | null>(null);
  const openAi = unfolded?.hash === hash ? unfolded.id : hash === "local-ai" || (hash !== "gemini" && local && !ownKey) ? "local-ai" : "gemini";
  const fold = (id: string) => ({ open: openAi === id, onToggle: () => setUnfolded({ hash, id: openAi === id ? null : id }) });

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
      toast(e instanceof Error ? e.message : "Couldn’t delete your data. Try again.", "bad");
      setDeleting(false);
    }
  }

  // "#gemini" names something partway down its page.
  useEffect(() => {
    const go = () => document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [tab]);

  return (
    <AppShell>
      <div className="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="lg:sticky lg:top-8">
          <h1 className="text-[2.125rem] sm:text-[2.75rem]">Settings</h1>
          <nav aria-label="Settings" className="mb-3 mt-2.5 grid grid-cols-5 gap-0.5 sm:mb-5 sm:mt-5 sm:gap-1 lg:mb-0 lg:mt-6 lg:flex lg:flex-col">
            {TABS.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                aria-current={tab === t.id ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-2xl py-1.5 text-[0.8125rem] tracking-[-0.02em] transition-colors sm:h-12 sm:flex-row sm:gap-2 sm:rounded-full sm:py-0 sm:text-[0.9375rem] sm:tracking-normal lg:h-11 lg:justify-start lg:gap-2.5 lg:pl-2.5 lg:pr-4",
                  tab === t.id ? "bg-surface font-semibold text-text shadow-[var(--shadow)]" : "text-text-2 hover:bg-[var(--track)] hover:text-text",
                )}
              >
                <Icon3D name={t.icon} className="size-7" />
                {t.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="min-w-0 space-y-3 sm:space-y-4">
          {tab === "general" && (
            <SettingGroup hue={3}>
              <SettingRow icon="person" label={guest ? "Not signed in" : "Signed in"} note={guest ? (APP_BUILD ? "Saved on this phone" : "Saved on this device") : email}>
                {guest ? (
                  !APP_BUILD && (
                    <Link href="/login" className={pillButton}>
                      Sign in to sync
                    </Link>
                  )
                ) : (
                  <button type="button" className={pillButton} onClick={() => signOut().then(() => router.push("/"))}>
                    Sign out
                  </button>
                )}
              </SettingRow>
              <SettingRow icon="palette" label="Appearance">
                <ThemePicker />
              </SettingRow>
              <SettingRow icon="cards" label="Pop quiz" labelId="pop-label" note={<NoteAction onClick={popNow}>Try one now</NoteAction>}>
                <Segmented
                  labelledBy="pop-label"
                  value={profile.popQuiz ?? "some"}
                  options={[
                    ["off", "Off"],
                    ["some", "Sometimes"],
                    ["often", "Often"],
                  ]}
                  onChange={(v) => updateProfile((p) => ({ ...p, popQuiz: v }))}
                />
              </SettingRow>
              <SettingRow icon="bell" label="Sounds and vibration" labelId="fx-label">
                <Switch labelledBy="fx-label" on={profile.effects ?? true} onChange={(v) => updateProfile((p) => ({ ...p, effects: v }))} />
              </SettingRow>
              {!APP_BUILD && (
                <SettingRow icon="mail" label="Email me when reviews are due" labelId="nudge-label" note={guest ? "Sign in to turn this on." : "At most once a day."}>
                  <Switch labelledBy="nudge-label" disabled={guest} on={profile.emailNudges} onChange={() => updateProfile((p) => ({ ...p, emailNudges: !p.emailNudges }))} />
                </SettingRow>
              )}
            </SettingGroup>
          )}

          {tab === "ai" && (
            <>
              <section aria-label="Your AI" data-hue={4} className="lens page rounded-[1.75rem] px-4 sm:px-7">
                <div className="pb-3 pt-4 sm:pb-4 sm:pt-6">
                  <h2 className="serif text-[1.5rem]">Your AI</h2>
                  <p className="mt-0.5 min-h-5.5 text-[0.9375rem] text-text-2" data-testid="ai-status">
                    {(ai || ownKey || local) && (
                      <>
                        Now using{" "}
                        <strong className="font-semibold text-text">
                          {ownKey
                            ? "Google Gemini (your key)"
                            : local
                              ? `On this device (${local.name})`
                              : ai?.mode === "ollama"
                                ? `Local (Ollama, ${ai.model})`
                                : ai?.mode === "gemini"
                                  ? `Google (${ai.model})`
                                  : "simple word matching, no AI"}
                        </strong>
                      </>
                    )}
                  </p>
                </div>
                <div className="divide-y divide-border border-t border-border md:grid md:grid-cols-2 md:divide-x md:divide-y-0">
                  <GeminiKeyCard onChange={setOwnKey} {...fold("gemini")} />
                  <LocalAiCard {...fold("local-ai")} />
                </div>
              </section>
              <SettingGroup>
                <SettingRow icon="cap" label="Reading level" labelId="level-label" note={LEVEL_NOTE[profile.level ?? "standard"]}>
                  <Segmented
                    labelledBy="level-label"
                    value={profile.level ?? "standard"}
                    options={[
                      ["simple", "Simple"],
                      ["standard", "Standard"],
                      ["advanced", "Advanced"],
                    ]}
                    onChange={(v) => updateProfile((p) => ({ ...p, level: v }))}
                  />
                </SettingRow>
                <SettingRow icon="bulb" label="Explanations lean on" labelId="style-label" note="It also follows what you ask for.">
                  <Segmented
                    labelledBy="style-label"
                    value={profile.style ?? "mixed"}
                    options={[
                      ["mixed", "Mix"],
                      ["compare", "Compare"],
                      ["example", "Examples"],
                      ["steps", "Steps"],
                    ]}
                    onChange={(v) => updateProfile((p) => ({ ...p, style: v }))}
                  />
                </SettingRow>
              </SettingGroup>
            </>
          )}

          {tab === "voice" && (
            <>
              <SettingGroup hue={5}>
                <SettingRow icon="mic" label="Dictation" note={(profile.dictation ?? "whisper") === "whisper" ? "Nothing you say is uploaded." : "Your browser may send audio to its maker."}>
                  <Segmented
                    label="Dictation engine"
                    value={profile.dictation ?? "whisper"}
                    options={[
                      ["whisper", "On this device"],
                      ["browser", "Browser’s built-in"],
                    ]}
                    onChange={(v) => updateProfile((p) => ({ ...p, dictation: v }))}
                  />
                </SettingRow>
                {(profile.dictation ?? "whisper") === "whisper" && <SpeechModelPicker />}
              </SettingGroup>
              <SettingGroup>
                <ReadVoicePicker />
                <SettingRow icon="bubble" label="Read replies aloud" labelId="speak-label">
                  <Switch labelledBy="speak-label" on={profile.speakReplies ?? true} onChange={(v) => updateProfile((p) => ({ ...p, speakReplies: v }))} />
                </SettingRow>
              </SettingGroup>
            </>
          )}

          {tab === "scroll-guard" && (
            <>
              <ScrollGuard />
              <EarnSettingsCard />
            </>
          )}

          {tab === "data" && (
            <>
              <SettingGroup hue={1}>
                <SettingRow icon="folder" label="Export everything" note="All your notebooks and progress, as one file.">
                  <button type="button" onClick={exportData} className={pillButton}>
                    Export
                  </button>
                </SettingRow>
                <SettingRow icon="lock" label="Delete all my data" note={guest ? "Removes everything from this device." : "Deletes your account and everything in it."}>
                  {!confirming && (
                    <button type="button" onClick={() => setConfirming(true)} className={cn(pillButton, "text-bad!")} aria-label="Delete all my data">
                      Delete
                    </button>
                  )}
                  {confirming && (
                    <div role="alertdialog" aria-labelledby="del-title" className="basis-full space-y-3 pt-1">
                      <h3 id="del-title">Delete everything?</h3>
                      <p className="text-[0.9375rem] text-text-2">
                        This removes all notebooks, diagrams and progress{guest ? " from this device" : " and permanently deletes your account"}. It can’t be undone. Type{" "}
                        <strong className="text-text">DELETE</strong> to confirm.
                      </p>
                      <input
                        aria-label="Type DELETE to confirm"
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        placeholder="DELETE"
                        autoComplete="off"
                        className="h-12 w-full rounded-full bg-[var(--track)] px-5 text-[0.9375rem] text-text placeholder:text-muted sm:max-w-xs"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button variant="danger" disabled={typed !== "DELETE" || deleting} onClick={wipe} className="rounded-full">
                          {deleting ? "Deleting…" : "Delete forever"}
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={deleting}
                          className="rounded-full"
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
                </SettingRow>
              </SettingGroup>
              <p className="px-4 text-[0.875rem] text-text-2 sm:px-7">
                We never sell your data. Read our{" "}
                <Link href="/privacy" className="underline underline-offset-4 hover:text-text">
                  privacy policy
                </Link>{" "}
                and{" "}
                <Link href="/terms" className="underline underline-offset-4 hover:text-text">
                  terms
                </Link>
                . The beta is for 18 and over.
              </p>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
