"use client";
import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { appList, appName } from "@/lib/guard";
import { nativeGuard, type NativeGuardState } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";

const box = "space-y-3 rounded-[22px] bg-surface-2 p-4";

function Step({ n, done, title, body, action }: { n: number; done: boolean; title: string; body: string; action?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={done ? "ui flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-on-primary" : "ui flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-ink text-[0.8125rem] font-semibold"}>
        {done ? <Check className="size-4" strokeWidth={2.5} aria-label="Done" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="ui text-[0.9375rem] font-semibold">{title}</p>
        <p className="ui text-[0.8125rem] text-text-2">{body}</p>
        {!done && action && <div className="mt-2">{action}</div>}
      </div>
    </li>
  );
}

/** In the Android app: the phone itself notices the distracting apps opening. No setup outside Linkly. */
export function AndroidGuard() {
  const toast = useToast();
  const { notebooks, profile } = useLinkly();
  const apps = profile.distractingApps ?? [];
  const [s, setS] = useState<NativeGuardState | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    nativeGuard.status().then(setS).catch(() => setS(null));
  }, []);

  useEffect(() => {
    refresh();
    // Coming back from Android's settings screens.
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  const set = async (enabled: boolean) => {
    setBusy(true);
    try {
      const next = await nativeGuard.configure(enabled, apps, notebooks);
      setS(next);
      if (enabled && next.missing?.length) toast(`Not on this phone: ${next.missing.map(appName).join(", ")}.`);
      else toast(enabled ? "Scroll guard is on." : "Scroll guard is off.", enabled ? "good" : undefined);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't change the scroll guard.", "bad");
    } finally {
      setBusy(false);
    }
  };

  if (!s) return null;
  const ready = s.usageAccess && apps.length > 0;

  return (
    <section aria-labelledby="sg-android" className={box}>
      <div>
        <h3 id="sg-android" className="ui text-[0.9375rem] font-semibold">
          Catch me when I open them
        </h3>
        <p className="ui text-[0.8125rem] text-text-2">
          When you open {apps.length ? appList(apps) : "one of your apps"} and reviews are waiting, Linkly comes up first. After that it leaves the app alone for 20 minutes.
        </p>
      </div>
      <ol className="space-y-4">
        <Step
          n={1}
          done={s.usageAccess}
          title="Allow usage access"
          body="Lets Linkly see which app is open. It never sees what you do inside it."
          action={
            <Button size="sm" variant="ink" onClick={() => nativeGuard.openUsageAccess()}>
              Open settings
            </Button>
          }
        />
        <Step
          n={2}
          done={s.notifications}
          title="Allow notifications"
          body="For the reminder, and the small notice that the guard is running."
          action={
            <Button size="sm" variant="ink" onClick={() => nativeGuard.requestNotifications().then(setS).catch(() => {})}>
              Allow
            </Button>
          }
        />
        <Step
          n={3}
          done={s.overlay}
          title="Let Linkly come to the front (optional)"
          body="With “Display over other apps”, your reviews open by themselves. Without it you get a notification to tap."
          action={
            <Button size="sm" variant="secondary" className="border border-ink bg-transparent" onClick={() => nativeGuard.openOverlay()}>
              Open settings
            </Button>
          }
        />
      </ol>
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {s.enabled ? (
          <>
            <span className="ui flex h-10 items-center gap-1.5 text-[0.875rem] font-semibold">
              <Check className="size-4" aria-hidden /> On{s.watching.length ? ` for ${appList(s.watching)}` : ""}
            </span>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => set(false)}>
              Turn off
            </Button>
          </>
        ) : (
          <Button size="sm" disabled={busy || !ready} onClick={() => set(true)}>
            Turn on
          </Button>
        )}
        {!apps.length && <span className="ui text-[0.8125rem] text-text-2">Pick your apps above first.</span>}
      </div>
    </section>
  );
}
