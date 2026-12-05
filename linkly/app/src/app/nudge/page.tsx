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

/** Opened by the phone automation (or a reminder) right before a distracting app. */
function Nudge() {
  const params = useSearchParams();
  const { notebooks, profile, ready } = useLinkly();
  const [skipped, setSkipped] = useState(false);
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

  const panel = (hue: number, icon: "clock" | "cap" | "play", kicker: string | null, title: string, line: string, actions?: React.ReactNode) => (
    <div className="relative isolate mx-auto w-full max-w-xl">
      <span aria-hidden className="disc -right-8 -top-8 -z-10 size-44 sm:-right-16 sm:-top-14 sm:size-64" style={{ background: `var(--pop-${hue})` }} />
      <div className="frost animate-pop-in rounded-[2rem] px-6 py-8 text-center sm:px-12 sm:py-10 low:py-6">
        <Icon3D name={icon} className="art-tile bg-[var(--track)] text-text [&>svg]:size-[44%] mx-auto size-18 sm:size-20 low:size-14" />
        {kicker && <p className="ui mt-4 text-[0.9375rem] text-text-2">{kicker}</p>}
        <h1 className="mt-1.5 text-[2.25rem] text-balance sm:text-[2.75rem] low:text-[2rem]">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-[1rem] text-text-2">{line}</p>
        {actions && <div className="mx-auto mt-6 flex max-w-xs flex-col gap-2.5 low:mt-4">{actions}</div>}
      </div>
    </div>
  );

  if (skipped) return panel(1, "play", null, "Enjoy the break.", `Switch back to ${app ?? "your app"} whenever you like. Your reviews will keep.`);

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
