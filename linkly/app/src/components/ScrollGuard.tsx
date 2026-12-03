"use client";
import { useEffect, useState } from "react";
import { BellOff, Check, Copy, Plus, X } from "lucide-react";
import { Bell } from "@/components/Icon3D";
import { SettingGroup } from "@/components/SettingRow";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { AndroidGuard } from "@/components/AndroidGuard";
import { hasNativeGuard } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";
import { DEFAULT_SCROLL_TIMES, GUARD_APPS, MAX_CUSTOM_APP, MAX_SCROLL_TIMES, appList, appName, isTime, nudgePath } from "@/lib/guard";
import { disablePush, enablePush, pushSupport, pushToken, testPush, type PushSupport } from "@/lib/push/client";

const MAX_APPS = 12;

const SUPPORT_TEXT: Record<Exclude<PushSupport, "ok">, string> = {
  "no-server": "Reminders aren't switched on for this Stickwell server yet.",
  unsupported: "This browser can't show reminders. Try Chrome, Edge, Firefox or Safari.",
  "ios-install": "On iPhone, reminders only work from the Home Screen app: tap Share, then Add to Home Screen, then open Stickwell from there.",
  denied: "Notifications are blocked for Stickwell. Allow them in your browser or phone settings, then try again.",
  "android-app": "Timed reminders don't work inside the Android app yet. Open Stickwell in Chrome on this phone to turn them on there.",
};

const chip = "inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--track)] px-4 text-[0.875rem] transition-colors hover:bg-surface-3 aria-pressed:bg-primary aria-pressed:text-on-primary";
const box = "space-y-4 py-6";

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
  const [phone, setPhone] = useState<"iphone" | "samsung" | "android">("iphone");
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
    if (/Android/i.test(navigator.userAgent)) setPhone(/SM-|Samsung/i.test(navigator.userAgent) ? "samsung" : "android");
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
  const named = apps.length ? appList(apps) : "TikTok, YouTube or Instagram";

  return (
    <SettingGroup title="Scroll guard" note={`A reminder about unfinished reviews, before you lose an hour to ${named}.`}>
      <section aria-labelledby="sg-apps" className={box}>
        <h3 id="sg-apps" className="text-[1rem] font-medium">Your distracting apps</h3>
        <div className="flex flex-wrap gap-2">
          {GUARD_APPS.map((a) => (
            <button type="button" key={a.id} aria-pressed={apps.includes(a.id)} onClick={() => toggleApp(a.id)} className={chip}>
              {apps.includes(a.id) && <Check className="size-4" aria-hidden />}
              {a.name}
            </button>
          ))}
          {apps
            .filter((id) => !GUARD_APPS.some((a) => a.id === id))
            .map((id) => (
              <button type="button" key={id} aria-pressed onClick={() => toggleApp(id)} className={chip} aria-label={`Remove ${id}`}>
                {appName(id)} <X className="size-4" aria-hidden />
              </button>
            ))}
        </div>
        <form
          className="flex max-w-sm gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addCustom();
          }}
        >
          <input className="h-11 w-full min-w-0 rounded-full bg-[var(--track)] px-5 text-[0.9375rem] text-text placeholder:text-muted" aria-label="Add another app" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={MAX_CUSTOM_APP} placeholder="Another app…" disabled={apps.length >= MAX_APPS} />
          <Button type="submit" variant="secondary" size="icon" className="size-11 shrink-0 rounded-full" aria-label="Add app" disabled={!custom.trim() || apps.length >= MAX_APPS}>
            <Plus className="size-5" aria-hidden />
          </Button>
        </form>
      </section>

      {native ? (
        <AndroidGuard />
      ) : (
        <>
          <section aria-labelledby="sg-times" className={box}>
            <div>
              <h3 id="sg-times" className="text-[1rem] font-medium">Reminders at scroll time</h3>
              <p className="mt-0.5 text-[0.875rem] text-text-2">When do you usually start scrolling?</p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {times.map((t, i) => (
                <li key={i} className="ui flex h-10 items-center gap-1 rounded-pill bg-[var(--track)] pl-4 pr-1">
                  <input
                    type="time"
                    aria-label={`Reminder time ${i + 1}`}
                    value={t}
                    onChange={(e) => isTime(e.target.value) && setTimes(times.map((x, j) => (j === i ? e.target.value : x)))}
                    className="bg-transparent text-[0.875rem] font-medium tabular-nums outline-none"
                  />
                  <button type="button" onClick={() => setTimes(times.filter((_, j) => j !== i))} className="flex size-7 items-center justify-center rounded-pill text-text-2 hover:bg-surface-2" aria-label={`Remove ${t}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
              {times.length < MAX_SCROLL_TIMES && (
                <li>
                  <button type="button"
                    className={chip}
                    onClick={() => {
                      const free = ["12:00", "16:00", "19:00", "21:00", "22:30", "08:00"].find((x) => !times.includes(x)) ?? "20:00";
                      setTimes([...times, free]);
                    }}
                  >
                    <Plus className="size-4" aria-hidden /> Add time
                  </button>
                </li>
              )}
            </ul>
            {support && support !== "ok" ? (
              <p className="ui text-[0.875rem] text-text-2" role="note">
                {SUPPORT_TEXT[support]}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {on ? (
                  <>
                    <span className="ui flex h-10 items-center gap-1.5 text-[0.875rem] font-semibold">
                      <Bell className="size-4" aria-hidden /> On for this device
                    </span>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={sendTest}>
                      Send a test
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={turnOff}>
                      <BellOff className="size-4" aria-hidden /> Turn off
                    </Button>
                  </>
                ) : (
                  <Button size="sm" disabled={busy || !support || !times.length} onClick={turnOn}>
                    Turn on for this device
                  </Button>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="sg-open" className={box}>
            <div>
              <h3 id="sg-open" className="text-[1rem] font-medium">Catch me when I open them</h3>
              <p className="mt-0.5 text-[0.875rem] text-text-2">
                Websites can&apos;t see other apps, but your phone can. Set it up once; nothing to download.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Your phone">
              {(
                [
                  ["iphone", "iPhone"],
                  ["samsung", "Samsung"],
                  ["android", "Other Android"],
                ] as const
              ).map(([id, label]) => (
                <button type="button" key={id} aria-pressed={phone === id} onClick={() => setPhone(id)} className={chip}>
                  {label}
                </button>
              ))}
            </div>

            {phone === "iphone" && (
              <ol className="list-decimal space-y-2 pl-5 text-[0.9375rem]">
                <li>
                  Open the <strong>Shortcuts</strong> app, go to <strong>Automation</strong>, and tap <strong>+</strong> (New Automation).
                </li>
                <li>
                  Pick <strong>App</strong>, choose {apps.length ? <strong>{appList(apps, 12)}</strong> : "your distracting apps"}, keep <strong>Is Opened</strong> ticked, choose{" "}
                  <strong>Run Immediately</strong>, then tap <strong>Next</strong>.
                </li>
                <li>
                  Tap <strong>New Blank Automation</strong> and add the action <strong>Show Alert</strong>. Type: <em>Reviews first? 5 minutes, then you&apos;re free.</em>
                </li>
                <li>
                  Add the action <strong>Open URLs</strong> and paste this link:
                  <CopyLink url={nudgeUrl} copied={copied} onCopy={copy} />
                </li>
                <li>
                  Tap <strong>Done</strong>. Now when you open one of those apps, you get asked first. <strong>OK</strong> opens your reviews, <strong>Cancel</strong> lets you scroll.
                </li>
              </ol>
            )}
            {phone === "samsung" && (
              <ol className="list-decimal space-y-2 pl-5 text-[0.9375rem]">
                <li>
                  Have the Stickwell app, or add Stickwell to your Home screen: in Chrome or Samsung Internet, open the menu and tap <strong>Add to Home screen</strong> (or{" "}
                  <strong>Install app</strong>).
                </li>
                <li>
                  Open <strong>Settings</strong>, then <strong>Modes and Routines</strong>, then <strong>Routines</strong>, and tap <strong>+</strong>.
                </li>
                <li>
                  Under <strong>If</strong>, choose <strong>App opened</strong> and pick {apps.length ? <strong>{appList(apps, 12)}</strong> : "your distracting apps"}.
                </li>
                <li>
                  Under <strong>Then</strong>, choose <strong>Apps</strong>, then <strong>Open an app</strong>, and pick <strong>Stickwell</strong>. Save the routine.
                </li>
                <li>Now opening one of those apps brings up Stickwell with your reviews first. Menu names can differ a little between phones.</li>
              </ol>
            )}
            {phone === "android" && (
              <p className="text-[0.9375rem] text-text-2">
                Most Android phones other than Samsung don&apos;t have a built-in &quot;app opened&quot; trigger. Use the scroll-time reminders above instead: they work on any Android phone in
                Chrome. You can also open this link anytime to check what&apos;s due:
                <CopyLink url={nudgeUrl} copied={copied} onCopy={copy} />
              </p>
            )}
          </section>
        </>
      )}
    </SettingGroup>
  );
}

function CopyLink({ url, copied, onCopy }: { url: string; copied: boolean; onCopy: () => void }) {
  return (
    <span className="mt-1.5 flex max-w-md items-center gap-2 rounded-pill bg-surface py-1 pl-4 pr-1">
      <code className="min-w-0 flex-1 truncate text-sm" data-testid="nudge-url">
        {url}
      </code>
      <Button size="sm" variant="ink" onClick={onCopy} aria-label="Copy link">
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </Button>
    </span>
  );
}
