"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Layers, Repeat } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ButtonLink, Spinner } from "@/components/ui";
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

  if (skipped) {
    return (
      <div className="sheet flex flex-col items-center gap-3 px-6 py-14 text-center">
        <h1 className="text-[2rem] leading-tight">Enjoy the break.</h1>
        <p className="max-w-sm text-text-2">Switch back to {app ?? "your app"} whenever you like. Your reviews will keep.</p>
      </div>
    );
  }

  return (
    <div className={something ? "sheet-ink flex flex-col gap-6 px-6 py-10" : "sheet flex flex-col gap-6 px-6 py-10"}>
      <div>
        {app && <p className="ui text-[0.9375rem] opacity-75">Before {app}…</p>}
        {something ? (
          <h1 className="mt-1 text-[2.25rem] leading-tight">
            <span className="font-display tabular-nums">{total || review}</span> {total ? (total === 1 ? "review is" : "reviews are") : review === 1 ? "connection is" : "connections are"} waiting
          </h1>
        ) : (
          <h1 className="mt-1 text-[2.25rem] leading-tight">You&apos;re all caught up.</h1>
        )}
        <p className="read mt-3 max-w-md opacity-80">
          {something
            ? `Five minutes now${streak > 0 ? ` keeps your ${streak}-day streak going` : ""}, then ${app ? `${app} is all yours` : "you're free"}.`
            : `Nothing is due right now. ${app ? `Go enjoy ${app}.` : "Enjoy the break."}`}
        </p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-2">
        {review > 0 && (
          <ButtonLink href="/session" size="lg" variant="paper">
            <Repeat className="size-5" strokeWidth={1.75} aria-hidden /> Review {review}
          </ButtonLink>
        )}
        {something && (
          <ButtonLink href="/feed" size="lg" variant={review > 0 ? "ink" : "paper"} className={review > 0 ? "border border-on-primary/40" : undefined}>
            <Layers className="size-5" strokeWidth={1.75} aria-hidden /> Swipe the feed{cards ? ` · ${cards} ${cards === 1 ? "flashcard" : "flashcards"}` : ""}
          </ButtonLink>
        )}
        <button
          type="button"
          onClick={() => {
            setSkipped(true);
            // In the Android app, go straight back to the app they opened.
            if (hasNativeGuard()) nativeGuard.back().catch(() => {});
          }}
          className="ui h-12 rounded-full text-[0.9375rem] font-medium underline-offset-4 opacity-75 hover:underline hover:opacity-100">
          {something ? "Not now" : "Close"}
        </button>
      </div>
    </div>
  );
}

export default function NudgePage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-xl">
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
