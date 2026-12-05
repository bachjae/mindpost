"use client";
import { useEffect, useState } from "react";
import { Check, Copy, Plus, X } from "lucide-react";
import { pillButton, SettingGroup, SettingRow } from "@/components/SettingRow";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { AndroidGuard } from "@/components/AndroidGuard";
import { hasNativeGuard } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";
import { DEFAULT_SCROLL_TIMES, GUARD_APPS, MAX_CUSTOM_APP, MAX_SCROLL_TIMES, appList, appName, isTime, nudgePath } from "@/lib/guard";
import { cn } from "@/lib/util";
import { disablePush, enablePush, pushSupport, pushToken, testPush, type PushSupport } from "@/lib/push/client";

const MAX_APPS = 12;

const SUPPORT_TEXT: Record<Exclude<PushSupport, "ok">, string> = {
  "no-server": "Reminders aren't switched on for this Mindpost server yet.",
  unsupported: "This browser can't show reminders. Try Chrome, Edge, Firefox or Safari.",
  "ios-install": "On iPhone, reminders only work from the Home Screen app: tap Share, then Add to Home Screen, then open Mindpost from there.",
  denied: "Notifications are blocked for Mindpost. Allow them in your browser or phone settings, then try again.",
  "android-app": "Timed reminders don't work inside the Android app yet. Open Mindpost in Chrome on this phone to turn them on there.",
};

const chip =
  "h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--track)] px-3.5 text-[0.875rem] transition-colors hover:bg-surface-3 aria-pressed:bg-primary aria-pressed:text-on-primary sm:px-4";
const PHONES = [
  ["iphone", "iPhone"],
  ["samsung", "Samsung"],
  ["android", "Other Android"],
] as const;
/** On phones the rest of the apps wait behind "More". */
const COMMON = 4;

/** Settings card: pick distracting apps, get reminders at scroll time, and set up an "app opened" automation. */
export function ScrollGuard() {
  const toast = useToast();
  const { notebooks, profile, updateProfile } = useLinkly();
  const apps = profile.distractingApps ?? [];
  const times = profile.scrollTimes ?? DEFAULT_SCROLL_TIMES;
  const [custom, setCustom] = useState("");
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState<(typeof PHONES)[number][0] | null>(null);
  const [more, setMore] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  // In the Android app the phone itself watches for the apps (see AndroidGuard).
  const [native, setNative] = useState(false);

  useEffect(() => {
    // Browser-only checks (service worker, permissions, user agent) must run after mount.
    const s = pushSupport();
    /* eslint-disable react-hooks/set-state-in-effect -- feature detection must run after mount */
    setSupport(s);
    setOrigin(window.location.origin);
    setNative(hasNativeGuard());
    /* eslint-enable react-hooks/set-state-in-effect */
    if (s === "ok" && Notification.permission === "granted") pushToken().then((t) => setOn(!!t));
  }, []);

  const toggleApp = (id: string) =>
    updateProfile((p) => {
      const cur = p.distractingApps ?? [];
      return { ...p, distractingApps: cur.includes(id) ? cur.filter((a) => a !== id) : [...cur, id].slice(0, MAX_APPS) };
    });

  const addCustom = () => {
    const name = custom.trim().slice(0, MAX_CUSTOM_APP);
    if (!name) return;
    const known = GUARD_APPS.find((a) => a.name.toLowerCase() === name.toLowerCase());
    const id = known?.id ?? name;
    if (!apps.some((a) => a.toLowerCase() === id.toLowerCase())) toggleApp(id);
    setCustom("");
  };

  // Kept in the order entered (sorting while someone edits a time would move the field under them).
  const setTimes = (next: string[]) => updateProfile((p) => ({ ...p, scrollTimes: [...new Set(next.filter(isTime))].slice(0, MAX_SCROLL_TIMES) }));

  const turnOn = async () => {
    setBusy(true);
    try {
      await enablePush({ times, apps, notebooks });
      setOn(true);
      toast("Reminders are on for this device.", "good");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      const s = pushSupport();
      setSupport(s);
      toast(code === "denied" ? SUPPORT_TEXT.denied : s !== "ok" ? SUPPORT_TEXT[s] : code || "Couldn't turn on reminders.", "bad");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      await disablePush();
      setOn(false);
      toast("Reminders are off for this device.");
    } catch {
      toast("Couldn't turn reminders off. Try again.", "bad");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    try {
      await testPush();
      toast("Sent! It should pop up in a few seconds.", "good");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't send a test.", "bad");
    } finally {
      setBusy(false);
    }
  };

  const nudgeUrl = `${origin}${nudgePath()}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(nudgeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Couldn't copy. Press and hold the link to copy it.", "bad");
    }
  };

  return (
    <SettingGroup title="Scroll guard" hue={1} note="Reviews first, then scroll.">
      <section aria-labelledby="sg-apps" className="space-y-2.5 pb-4 pt-3 sm:space-y-3 sm:pb-6 sm:pt-5">
        <h3 id="sg-apps" className="text-[1rem] font-medium!">
          Your distracting apps
        </h3>
        <div className="flex flex-wrap gap-2">
          {GUARD_APPS.map((a, i) => (
            <button
              type="button"
              key={a.id}
              aria-pressed={apps.includes(a.id)}
              onClick={() => toggleApp(a.id)}
              className={cn(chip, more || i < COMMON || apps.includes(a.id) ? "inline-flex" : "hidden sm:inline-flex")}
            >
              {apps.includes(a.id) && <Check className="size-4" aria-hidden />}
              {a.name}
            </button>
          ))}
          {apps
            .filter((id) => !GUARD_APPS.some((a) => a.id === id))
            .map((id) => (
              <button type="button" key={id} aria-pressed onClick={() => toggleApp(id)} className={cn(chip, "inline-flex")} aria-label={`Remove ${id}`}>
                {appName(id)} <X className="size-4" aria-hidden />
              </button>
            ))}
          {!more && (
            <button type="button" aria-expanded={false} onClick={() => setMore(true)} className={cn(chip, "inline-flex sm:hidden")}>
              More
            </button>
          )}
          <form
            className="flex h-10 min-w-32 max-w-60 flex-1 items-center rounded-full bg-[var(--track)] pl-3.5 focus-within:outline focus-within:outline-2 focus-within:outline-text"
            onSubmit={(e) => {
              e.preventDefault();
              addCustom();
            }}
          >
            <input
              className="h-full w-full min-w-0 bg-transparent text-[0.875rem] text-text placeholder:text-muted focus:outline-none!"
              aria-label="Add another app"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={MAX_CUSTOM_APP}
              placeholder="Another app"
              disabled={apps.length >= MAX_APPS}
            />
            <button
              type="submit"
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-text transition-opacity disabled:opacity-40"
              aria-label="Add app"
              disabled={!custom.trim() || apps.length >= MAX_APPS}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      </section>

      {native ? (
        <AndroidGuard />
      ) : (
        <>
          <section aria-labelledby="sg-times">
            <SettingRow
              icon="bell"
              label={
                <h3 id="sg-times" className="text-[1rem] font-medium!">
                  Reminders at scroll time
                </h3>
              }
              note={support && support !== "ok" ? <span role="note">{SUPPORT_TEXT[support]}</span> : "When do you usually start scrolling?"}
            >
              <ul className="flex flex-wrap gap-2 sm:max-w-[19.5rem] sm:justify-end">
                {times.map((t, i) => (
                  <li key={i} className="flex h-10 items-center rounded-full bg-[var(--track)] pl-3">
                    <input
                      type="time"
                      aria-label={`Reminder time ${i + 1}`}
                      value={t}
                      onChange={(e) => isTime(e.target.value) && setTimes(times.map((x, j) => (j === i ? e.target.value : x)))}
                      className="h-10 bg-transparent text-[0.875rem] font-medium tabular-nums outline-none [&::-webkit-calendar-picker-indicator]:hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setTimes(times.filter((_, j) => j !== i))}
                      className="flex size-10 items-center justify-center rounded-full text-text-2 hover:text-text"
                      aria-label={`Remove ${t}`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
                {times.length < MAX_SCROLL_TIMES && (
                  <li>
                    <button
                      type="button"
                      aria-label="Add time"
                      title="Add time"
                      className="flex size-10 items-center justify-center rounded-full bg-[var(--track)] transition-colors hover:bg-surface-3"
                      onClick={() => {
                        const free = ["12:00", "16:00", "19:00", "21:00", "22:30", "08:00"].find((x) => !times.includes(x)) ?? "20:00";
                        setTimes([...times, free]);
                      }}
                    >
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </li>
                )}
              </ul>
              {(!support || support === "ok") && (
                <div className="flex basis-full flex-wrap items-center gap-2 sm:pl-13">
                  {on ? (
                    <>
                      <span className="mr-2 text-[0.875rem] font-semibold">On for this device</span>
                      <button type="button" className={pillButton} disabled={busy} onClick={sendTest}>
                        Send a test
                      </button>
                      <button type="button" className={pillButton} disabled={busy} onClick={turnOff}>
                        Turn off
                      </button>
                    </>
                  ) : (
                    <Button className="rounded-full px-5!" disabled={busy || !support || !times.length} onClick={turnOn}>
                      Turn on for this device
                    </Button>
                  )}
                </div>
              )}
            </SettingRow>
          </section>

          <section aria-labelledby="sg-open">
            <SettingRow
              icon="shield"
              label={
                <h3 id="sg-open" className="text-[1rem] font-medium!">
                  Catch me when I open them
                </h3>
              }
              note="Your phone can ask first. Which one?"
            >
              <div className="flex max-w-full grow rounded-full bg-[var(--track)] p-0.5 sm:grow-0 sm:p-1" role="group" aria-label="Your phone">
                {PHONES.map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={phone === id}
                    aria-expanded={phone === id}
                    aria-controls="sg-steps"
                    onClick={() => setPhone(phone === id ? null : id)}
                    className={cn(
                      "h-10 grow whitespace-nowrap rounded-full px-2.5 text-[0.875rem] transition-colors sm:px-4",
                      phone === id ? "bg-surface font-semibold text-text shadow-[var(--shadow)] dark:bg-border-strong" : "text-text-2 hover:text-text",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </SettingRow>
            <div id="sg-steps" hidden={!phone} className="pb-5">
              {phone === "iphone" && (
                <ol className="list-decimal space-y-1.5 pl-5 text-[0.9375rem]">
                  <li>
                    In the <strong>Shortcuts</strong> app, open <strong>Automation</strong> and tap <strong>+</strong>.
                  </li>
                  <li>
                    Pick <strong>App</strong>, choose {apps.length ? <strong>{appList(apps, 12)}</strong> : "your distracting apps"}, keep <strong>Is Opened</strong> ticked, choose{" "}
                    <strong>Run Immediately</strong>, then <strong>Next</strong>.
                  </li>
                  <li>
                    Tap <strong>New Blank Automation</strong>, add <strong>Show Alert</strong>, and type: <em>Reviews first? 5 minutes, then you’re free.</em>
                  </li>
                  <li>
                    Add <strong>Open URLs</strong> and paste this link:
                    <CopyLink url={nudgeUrl} copied={copied} onCopy={copy} />
                  </li>
                  <li>
                    Tap <strong>Done</strong>. When you open one of those apps, <strong>OK</strong> opens your reviews and <strong>Cancel</strong> lets you scroll.
                  </li>
                </ol>
              )}
              {phone === "samsung" && (
                <ol className="list-decimal space-y-1.5 pl-5 text-[0.9375rem]">
                  <li>
                    Have the Mindpost app, or add Mindpost to your Home screen from the menu in Chrome or Samsung Internet (<strong>Add to Home screen</strong> or <strong>Install app</strong>).
                  </li>
                  <li>
                    In <strong>Settings</strong>, open <strong>Modes and Routines</strong>, then <strong>Routines</strong>, and tap <strong>+</strong>.
                  </li>
                  <li>
                    Under <strong>If</strong>, choose <strong>App opened</strong> and pick {apps.length ? <strong>{appList(apps, 12)}</strong> : "your distracting apps"}.
                  </li>
                  <li>
                    Under <strong>Then</strong>, choose <strong>Apps</strong>, then <strong>Open an app</strong>, and pick <strong>Mindpost</strong>. Save the routine.
                  </li>
                  <li>Opening one of those apps now brings up your reviews. Menu names differ a little between phones.</li>
                </ol>
              )}
              {phone === "android" && (
                <div className="space-y-1 text-[0.9375rem]">
                  <p className="text-text-2">Other Android phones can’t tell when an app opens, so use the reminders above. This link shows what’s due at any time:</p>
                  <CopyLink url={nudgeUrl} copied={copied} onCopy={copy} />
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </SettingGroup>
  );
}

function CopyLink({ url, copied, onCopy }: { url: string; copied: boolean; onCopy: () => void }) {
  return (
    <span className="mt-1.5 flex max-w-md items-center gap-2 rounded-full bg-[var(--track)] py-1 pl-4 pr-1">
      <span className="min-w-0 flex-1 truncate text-[0.875rem]" data-testid="nudge-url">
        {url}
      </span>
      <Button onClick={onCopy} aria-label="Copy link" className="rounded-full">
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </span>
  );
}
