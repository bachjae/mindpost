"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { AppShell } from "@/components/AppShell";
import { Icon3D } from "@/components/Icon3D";
import { pill, quietPill, textButton } from "@/components/practice/Stage";
import { Spinner } from "@/components/ui";
import { appName } from "@/lib/guard";
import { hasNativeGuard, nativeGuard } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countDueCards, reviewCounts } from "@/lib/srs";
import { currentStreak } from "@/lib/util";
import { PASS_MIN, access, balanceMs, earnSettings, gate, minutesText, spend, tierMinutes, today, takePass } from "@/lib/earn";

/** Opened by the phone automation (or a reminder) right before a distracting app. */
function Nudge() {
  const params = useSearchParams();
  const { notebooks, profile, ready, updateProfile } = useLinkly();
  const [skipped, setSkipped] = useState(false);
  const [started, setStarted] = useState<number | null>(null);
  const raw = params.get("app")?.slice(0, 40).trim();
  const app = raw ? appName(raw) : null;

  if (!ready) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const counts = reviewCounts(notebooks, profile);
  const cards = countDueCards(notebooks);
  const review = counts.due + counts.freshToday;
  const total = counts.due + cards;
  const streak = currentStreak(profile);
  const something = review > 0 || cards > 0;

  const panel = (hue: number, icon: "clock" | "cap" | "play" | "lock", kicker: string | null, title: string, line: string, actions?: React.ReactNode) => (
    <div className="relative isolate mx-auto w-full max-w-xl">
      <span aria-hidden className="disc -right-8 -top-8 -z-10 size-44 sm:-right-16 sm:-top-14 sm:size-64" style={{ background: `var(--pop-${hue})` }} />
      <div className="frost animate-pop-in rounded-[2rem] px-6 py-8 text-center sm:px-12 sm:py-10 low:py-6">
        <Icon3D name={icon} className="mx-auto size-24 sm:size-32 low:size-20" />
        {kicker && <p className="ui mt-4 text-[0.9375rem] text-text-2">{kicker}</p>}
        <h1 className="mt-1.5 text-[2.25rem] text-balance sm:text-[2.75rem] low:text-[2rem]">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-[1rem] text-text-2">{line}</p>
        {actions && <div className="mx-auto mt-6 flex max-w-xs flex-col gap-2.5 low:mt-4">{actions}</div>}
      </div>
    </div>
  );

  if (skipped) return panel(1, "play", null, "Enjoy the break.", `Switch back to ${app ?? "your app"} whenever you like. Your reviews will keep.`);

  // Earned scroll time: the apps are locked until today's reviews are done, then run on minutes earned by studying.
  const state = access(profile, notebooks);
  if (state !== "off") {
    const native = hasNativeGuard();
    const name = app ?? "your apps";
    const bank = balanceMs(profile);
    const g = gate(profile, notebooks);
    const s = earnSettings(profile);
    const day = today(profile);
    const backToApp = () => nativeGuard.back().catch(() => {});
    const study = (
      <>
        {review > 0 && (
          <Link href="/session" className={pill}>
            Review {review}
            <ArrowRight className="size-4" weight="bold" aria-hidden />
          </Link>
        )}
        {cards > 0 && (
          <Link href="/feed" className={review > 0 ? quietPill : pill}>
            Flip {cards} {cards === 1 ? "flashcard" : "flashcards"}
          </Link>
        )}
        {!review && !cards && (
          <Link href="/home" className={pill}>
            Pick something to practise
          </Link>
        )}
      </>
    );
    if (started !== null)
      return panel(1, "play", null, `${minutesText(started)} on the clock`, native ? `Mindpost counts the time while ${name} is open.` : `Go and enjoy ${name}. ${minutesText(bank)} left in your bank after this.`);
    if (state === "locked") {
      const left = Math.max(0, g.goal - g.done);
      return panel(
        4,
        "lock",
        app ? `Before ${app}…` : "Scroll time",
        `${left} more ${left === 1 ? "answer" : "answers"} to unlock`,
        `${name === "your apps" ? "Your apps open" : `${name} opens`} once today's ${g.goal} answers are done. Every set you finish adds scroll time, more for a better score.`,
        <>
          <GateBar done={g.done} goal={g.goal} />
          {study}
          {s.pass && !day.passUsed && (
            <button
              type="button"
              className={textButton}
              onClick={() => {
                updateProfile((p) => takePass(p));
                setStarted(PASS_MIN * 60_000);
                if (native) setTimeout(backToApp, 1200);
              }}
            >
              Need it now? Use today&apos;s {PASS_MIN}-minute pass
            </button>
          )}
        </>,
      );
    }
    if (state === "empty")
      return panel(
        3,
        "clock",
        app ? `Before ${app}…` : "Scroll time",
        "Your scroll time is used up",
        `Finish a study set to earn more: ${tierMinutes("great", s)} minutes for 90% or better, ${tierMinutes("good", s)} for 70% or better.`,
        study,
      );
    // Open: minutes in the bank.
    const chunk = Math.min(bank, 5 * 60_000);
    return panel(
      1,
      "play",
      app ? `Before ${app}…` : "Scroll time",
      `${minutesText(bank)} of scroll time left`,
      native ? `Time in ${name} comes out of your bank. When it runs out, Mindpost comes back with a quick set to earn more.` : `How long are you going for? It comes out of your bank. A study set earns more.`,
      <>
        {native ? (
          <button type="button" onClick={backToApp} className={pill}>
            Go to {name}
          </button>
        ) : (
          <button
            type="button"
            className={pill}
            onClick={() => {
              updateProfile((p) => spend(p, chunk));
              setStarted(chunk);
            }}
          >
            Use {minutesText(chunk)}
          </button>
        )}
        {(review > 0 || cards > 0) && (
          <Link href={review > 0 ? "/session" : "/feed"} className={quietPill}>
            Study first and earn more
          </Link>
        )}
      </>,
    );
  }

  const n = total || review;
  return panel(
    something ? 4 : 1,
    something ? "clock" : "cap",
    app ? `Before ${app}…` : "Before you scroll",
    something ? `${n} ${total ? (n === 1 ? "review is" : "reviews are") : n === 1 ? "connection is" : "connections are"} waiting` : "You're all caught up",
    something
      ? `Five minutes now${streak > 0 ? ` keeps your ${streak}-day streak going` : ""}, then ${app ? `${app} is all yours` : "you\u2019re free"}.`
      : `Nothing is due. ${app ? `Go and enjoy ${app}.` : "Enjoy the break."}`,
    <>
      {review > 0 && (
        <Link href="/session" className={pill}>
          Review {review}
          <ArrowRight className="size-4" weight="bold" aria-hidden />
        </Link>
      )}
      {something && (
        <Link href="/feed" className={review > 0 ? quietPill : pill}>
          {cards ? `Flip ${cards} ${cards === 1 ? "flashcard" : "flashcards"}` : "Flip some flashcards"}
        </Link>
      )}
      <button
        type="button"
        onClick={() => {
          setSkipped(true);
          // In the Android app, go straight back to the app they opened.
          if (hasNativeGuard()) nativeGuard.back().catch(() => {});
        }}
        className={textButton}
      >
        {something ? "Not now" : "Close"}
      </button>
    </>,
  );
}

export default function NudgePage() {
  return (
    <AppShell>
      <div className="stage stage-chrome justify-center">
        <Suspense
          fallback={
            <div className="flex h-48 items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <Nudge />
        </Suspense>
      </div>
    </AppShell>
  );
}

/** Today's answers toward the daily unlock. */
function GateBar({ done, goal }: { done: number; goal: number }) {
  const v = Math.min(1, goal ? done / goal : 1);
  return (
    <div className="mb-2" data-testid="gate-bar">
      <div className="ui mb-1.5 flex justify-between text-[0.8125rem] text-text-2">
        <span>Today</span>
        <span className="tabular-nums">
          {Math.min(done, goal)} of {goal}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--track)]" role="progressbar" aria-label="Answers today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(done, goal)}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${v * 100}%` }} />
      </div>
    </div>
  );
}
