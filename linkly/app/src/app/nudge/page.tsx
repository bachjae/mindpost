"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Repeat } from "lucide-react";
import { Flame, Layers, ShieldAlert } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { ButtonLink, Spinner } from "@/components/ui";
import { appName } from "@/lib/guard";
import { hasNativeGuard, nativeGuard } from "@/lib/guard-native";
import { useLinkly } from "@/lib/store/StoreProvider";
import { countDueCards, reviewCounts } from "@/lib/srs";
import { cn, currentStreak } from "@/lib/util";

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
      <div data-hue={1} className="card-hue flex flex-col items-center gap-3 px-6 py-14 text-center">
        <span className="emblem-hue flex size-12 items-center justify-center rounded-2xl">
          <Check className="size-6" strokeWidth={2.25} aria-hidden />
        </span>
        <h1 className="mt-2 text-[1.75rem] font-bold tracking-[-0.03em] leading-tight">Enjoy the break.</h1>
        <p className="max-w-sm text-[0.9375rem] text-text-2">
          Switch back to {app ?? "your app"} whenever you like. Your reviews will keep.
        </p>
      </div>
    );
  }

  return (
    <div data-hue={something ? 5 : 1} className="card-hue relative overflow-hidden p-6 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-12 size-56 rounded-full opacity-35 blur-3xl"
        style={{ background: something ? "var(--accent-glow, rgba(124,102,220,0.28))" : "var(--hue-glow, rgba(16,185,129,0.22))" }}
      />

      <div className="relative flex flex-col gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="ui inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-2 px-2.5 py-1 text-[0.75rem] font-medium text-text-2">
              {something ? <ShieldAlert className="size-3.5 text-[color:var(--accent-text,var(--text))]" strokeWidth={2} aria-hidden /> : <Check className="size-3.5 text-[color:var(--good)]" strokeWidth={2.25} aria-hidden />}
              {app ? `Before ${app}…` : "Focus check"}
            </span>
            {streak > 0 && (
              <span className="mono inline-flex items-center gap-1 rounded-pill border border-border bg-surface-2 px-2.5 py-1 text-[0.75rem] font-semibold text-text">
                <Flame className="size-3.5 fill-flame text-flame" strokeWidth={2} aria-hidden />
                {streak}d streak
              </span>
            )}
          </div>

          {something ? (
            <h1 className="mt-4 text-[1.875rem] font-bold tracking-[-0.03em] leading-tight sm:text-[2.125rem]">
              <span className="mono text-[color:var(--accent-text,var(--text))]">{total || review}</span>{" "}
              {total ? (total === 1 ? "review is" : "reviews are") : review === 1 ? "connection is" : "connections are"} waiting
            </h1>
          ) : (
            <h1 className="mt-4 text-[1.875rem] font-bold tracking-[-0.03em] leading-tight sm:text-[2.125rem]">
              You&apos;re all caught up.
            </h1>
          )}

          <p className="read mt-2.5 max-w-md text-[0.9875rem] text-text-2">
            {something
              ? `Five minutes now${streak > 0 ? ` keeps your ${streak}-day streak going` : ""}, then ${app ? `${app} is all yours` : "you\u2019re free"}.`
              : `Nothing is due right now. ${app ? `Go enjoy ${app}.` : "Enjoy the break."}`}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5">
          {review > 0 && (
            <ButtonLink href="/session" size="lg" className="btn-accent rounded-xl">
              <Repeat className="size-4" strokeWidth={2} aria-hidden /> Review {review}
            </ButtonLink>
          )}
          {something && (
            <ButtonLink
              href="/feed"
              size="lg"
              variant={review > 0 ? "secondary" : "primary"}
              className={cn("rounded-xl", review === 0 && "btn-accent")}
            >
              <Layers className="size-4" strokeWidth={2} aria-hidden /> Swipe the feed
              {cards ? ` \u00b7 ${cards} ${cards === 1 ? "flashcard" : "flashcards"}` : ""}
            </ButtonLink>
          )}
          <button
            type="button"
            onClick={() => {
              setSkipped(true);
              // In the Android app, go straight back to the app they opened.
              if (hasNativeGuard()) nativeGuard.back().catch(() => {});
            }}
            className="ui mt-1 h-10 rounded-lg text-[0.875rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            {something ? "Not now" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function NudgePage() {
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-xl py-4 sm:py-10">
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
