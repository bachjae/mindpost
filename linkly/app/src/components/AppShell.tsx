"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, Home, Mic, Plus, Settings, Zap } from "lucide-react";
import { setEffects } from "@/lib/fx";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey, hueOf } from "@/lib/util";
import { prepareNaturalVoice, setReadVoice } from "@/lib/voice/speak";
import { levelInfo } from "@/lib/xp";
import { Enricher } from "./Enricher";
import { ArtImage, artFor } from "./NotebookArt";
import { PopQuiz } from "./PopQuiz";
import { PushSync } from "./PushSync";
import { Spinner } from "./ui";

/** The Linkly mark and wordmark: two ideas, linked. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("ui inline-flex items-center gap-2 text-[1.1875rem] font-extrabold tracking-[-0.035em]", className)}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <rect width="26" height="26" rx="8" fill="var(--ink)" />
        <path d="M9 17 17 9" stroke="var(--bg)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="8.5" cy="17.5" r="3" fill="var(--nb-5)" />
        <circle cx="17.5" cy="8.5" r="3" fill="var(--nb-1)" />
      </svg>
      Linkly
    </span>
  );
}

/** The student, as an initial in a pastel circle. Opens their progress. */
export function Avatar({ className }: { className?: string }) {
  const { profile } = useLinkly();
  const initial = (profile.displayName?.trim()[0] ?? "Y").toUpperCase();
  return (
    <Link href="/study" aria-label="Your progress" className={cn("flex size-10 shrink-0 items-center justify-center rounded-pill bg-nb-5 text-[0.9375rem] font-bold text-ink ring-2 ring-surface transition-transform hover:scale-105", className)}>
      {initial}
    </Link>
  );
}

/** Days in a row. The flame lights once you've studied today. */
export function StreakChip({ className }: { className?: string }) {
  const { profile, ready } = useLinkly();
  if (!ready) return null;
  const streak = currentStreak(profile);
  const today = (profile.days[dayKey()]?.reviews ?? 0) > 0;
  return (
    <Link
      href="/study"
      aria-label={`${streak} day streak${today ? "" : ", not yet studied today"}`}
      className={cn("ui flex h-10 items-center gap-1.5 rounded-pill bg-surface px-3.5 text-[0.875rem] font-bold tabular-nums shadow-[var(--shadow)] transition-colors hover:bg-surface-2", className)}
    >
      <Flame className={cn("size-[1.125rem]", today ? "fill-flame text-flame" : "text-muted")} strokeWidth={2} aria-hidden />
      {streak}
    </Link>
  );
}

/** The level and how far to the next one, as a thin bar (Progress). */
export function LevelBar({ className, compact }: { className?: string; compact?: boolean }) {
  const { profile } = useLinkly();
  const lv = levelInfo(profile.xp);
  return (
    <Link href="/study" className={cn("ui block", className)} aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} points to the next level`}>
      <span className="flex items-baseline justify-between gap-2 text-[0.75rem]">
        <span className="font-semibold">Level {lv.level}</span>
        {!compact && (
          <span className="tabular-nums text-muted">
            {lv.into} / {lv.need} XP
          </span>
        )}
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-pill bg-surface-3">
        <span className="block h-full rounded-pill bg-ink transition-[width] duration-500" style={{ width: `${Math.max(3, Math.round(lv.progress * 100))}%` }} />
      </span>
    </Link>
  );
}

const TABS = [
  { href: "/home", label: "Home", icon: Home, match: (p: string) => p === "/home" || (p.startsWith("/nb/") && !p.endsWith("/ask")) },
  { href: "/review", label: "Review", icon: Zap, match: (p: string) => p.startsWith("/review") || p.startsWith("/feed") || p.startsWith("/session") || p.startsWith("/play") },
  { href: "/new", label: "Add", icon: Plus, match: (p: string) => p.startsWith("/new") },
  { href: "/talk", label: "Talk", icon: Mic, match: (p: string) => p.startsWith("/talk") || p.endsWith("/ask") },
];

/** How many are waiting. */
function DueCount({ n, className }: { n: number; className?: string }) {
  return <span className={cn("flex h-5 min-w-5 items-center justify-center rounded-pill bg-ink px-1.5 text-[0.6875rem] font-bold tabular-nums text-on-primary", className)}>{n > 99 ? "99+" : n}</span>;
}

/**
 * App chrome.
 * Wide screens: a sidebar with Home, Review and Talk, then every notebook with its pastel and its object.
 * Phones: a small top bar, and a floating dark pill under the thumb (Home, Review, +, Talk).
 * `focus` removes all chrome (answering screens, the editor); `wide` gives the whole width; `narrow` keeps a reading column;
 * `immersive` fills the screen between the bars, with no top bar on phones.
 * Redirects to onboarding until age is confirmed.
 */
export function AppShell({
  children,
  wide = false,
  narrow = false,
  requireOnboarded = true,
  focus = false,
  immersive = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
  narrow?: boolean;
  requireOnboarded?: boolean;
  focus?: boolean;
  immersive?: boolean;
}) {
  const { ready, profile, notebooks } = useLinkly();
  const pathname = usePathname();
  const router = useRouter();
  const due = ready ? practiceCounts(notebooks, profile).due : 0;

  // The reading voice is a setting; speak() is called from many places, so it learns the choice here.
  useEffect(() => {
    setReadVoice(profile.readVoice, profile.readVoiceId);
    // Once downloaded, have the natural voice ready before it's needed (after the page has settled).
    const t = setTimeout(prepareNaturalVoice, 4000);
    return () => clearTimeout(t);
  }, [profile.readVoice, profile.readVoiceId]);

  useEffect(() => setEffects(profile.effects), [profile.effects]);

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  const shown = ready && (profile.ageConfirmed || !requireOnboarded);
  const row = (active: boolean) => cn("flex items-center gap-3 rounded-pill px-3 transition-colors", active ? "bg-surface font-semibold text-text shadow-[var(--shadow)]" : "font-medium text-text-2 hover:bg-surface/60 hover:text-text");
  const settingsLink = (
    <Link href="/settings" aria-label="Settings" aria-current={pathname === "/settings" ? "page" : undefined} className={cn("flex size-10 shrink-0 items-center justify-center rounded-pill transition-colors", pathname === "/settings" ? "bg-surface text-text shadow-[var(--shadow)]" : "text-text-2 hover:bg-surface hover:text-text")}>
      <Settings className="size-[1.1875rem]" strokeWidth={1.75} aria-hidden />
    </Link>
  );

  return (
    <div className={cn("flex flex-col", immersive ? "h-dvh overflow-hidden" : "min-h-dvh", !focus && "lg:pl-64")}>
      <PushSync />
      <Enricher />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-pill focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>

      {/* Wide screens: the sidebar */}
      {!focus && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto bg-side px-4 pb-4 pt-6 lg:flex">
          <Link href="/home" aria-label="Linkly home" className="mb-7 flex items-center px-2">
            <Logo />
          </Link>
          <Link href="/new" className="ui btn-go mb-6 flex h-11 shrink-0 items-center justify-center gap-2 rounded-pill text-[0.875rem]">
            <Plus className="size-4" strokeWidth={2.5} aria-hidden /> New notes
          </Link>
          <nav aria-label="Main" className="ui flex flex-col gap-1">
            {TABS.filter((t) => t.href !== "/new").map(({ href, label, icon: Icon, match }) => {
              // Inside a notebook it's the notebook's own row that is lit, not Home.
              const active = match(pathname) && !(href === "/home" && pathname.startsWith("/nb/"));
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(row(active), "h-10 text-[0.875rem]")}>
                  <Icon className="size-[1.125rem]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                  {label}
                  {href === "/review" && due > 0 && <DueCount n={due} className="ml-auto" />}
                </Link>
              );
            })}
          </nav>
          {shown && notebooks.length > 0 && (
            <nav aria-label="Notebooks" className="ui mt-8 flex min-h-0 flex-col gap-1">
              <p className="px-3 pb-1.5 text-[0.75rem] font-semibold text-muted">Notebooks</p>
              {notebooks.slice(0, 10).map((nb) => {
                const active = pathname.startsWith(`/nb/${nb.id}`);
                return (
                  <Link key={nb.id} href={`/nb/${nb.id}`} data-hue={hueOf(nb.id)} aria-current={active ? "page" : undefined} className={cn(row(active), "min-h-10 py-1.5 pl-1.5 text-[0.8125rem] leading-snug")}>
                    <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-pill" style={{ background: "var(--hue)" }}>
                      <ArtImage art={artFor(nb)} className="size-5" />
                    </span>
                    <span className="truncate">{nb.title}</span>
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="mt-auto flex items-center gap-2 pt-6">
            {shown && <Avatar className="size-9" />}
            {shown && <StreakChip className="h-9 shadow-none" />}
            <span className="flex-1" />
            {settingsLink}
          </div>
        </aside>
      )}

      {/* Phones and tablets: a small top bar */}
      {!focus && (
        <header className={cn("sticky top-0 z-30 bg-bg/85 backdrop-blur-md lg:hidden", immersive && "hidden sm:block")}>
          <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-5 sm:px-6">
            <Link href="/home" aria-label="Linkly home" className="mr-3">
              <Logo />
            </Link>
            <nav aria-label="Main" className="ui hidden flex-1 items-center gap-1 sm:flex">
              {TABS.map(({ href, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex h-9 items-center gap-1.5 rounded-pill px-3.5 text-[0.875rem] font-semibold transition-colors", active ? "bg-ink text-on-primary" : "text-text-2 hover:bg-surface hover:text-text")}>
                    <Icon className="size-4" strokeWidth={2} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <span className="ml-auto" />
            {settingsLink}
            {shown && <Avatar />}
          </div>
        </header>
      )}

      <main
        id="main"
        className={cn(
          "mx-auto w-full flex-1",
          immersive ? "min-h-0 max-w-none pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-0" : wide ? "max-w-none" : cn("px-5 pt-2 sm:px-6 sm:pt-6 lg:px-12 lg:pt-12", narrow || focus ? "max-w-3xl" : "max-w-3xl lg:max-w-6xl"),
          !wide && !immersive && (focus ? "pb-8" : "pb-32 sm:pb-16"),
        )}
      >
        {shown ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>

      {!focus && shown && <PopQuiz />}

      {/* Phones: the floating dark pill */}
      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-[max(0.875rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 sm:hidden">
          <div className="ui flex h-16 w-full max-w-[22rem] items-center justify-between rounded-pill bg-[#18171d] px-2 shadow-[0_12px_32px_-8px_rgb(24_23_29/0.45)] ring-1 ring-white/10">
            {TABS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              if (href === "/new")
                return (
                  <Link key={href} href={href} aria-label="Add notes" aria-current={active ? "page" : undefined} className="flex size-12 items-center justify-center rounded-pill bg-white text-[#18171d] transition-transform active:scale-95">
                    <Plus className="size-6" strokeWidth={2.5} aria-hidden />
                  </Link>
                );
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={label}
                  className={cn("relative flex h-12 items-center justify-center gap-2 rounded-pill text-[0.8125rem] font-bold transition-colors", active ? "bg-white/15 px-4 text-white" : "w-12 text-white/55 hover:text-white")}
                >
                  <Icon className="size-[1.3125rem]" strokeWidth={active ? 2.25 : 1.9} aria-hidden />
                  {active && <span aria-hidden>{label}</span>}
                  {href === "/review" && due > 0 && !active && <span className="absolute right-1.5 top-1.5 size-2 rounded-pill bg-[#58cc02] ring-2 ring-[#18171d]" aria-hidden />}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
