"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Flame, Home, Mic, Plus, Search, Settings, Zap } from "lucide-react";
import { setEffects } from "@/lib/fx";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey, hueOf } from "@/lib/util";
import { prepareNaturalVoice, setReadVoice } from "@/lib/voice/speak";
import { levelInfo } from "@/lib/xp";
import { CommandPalette } from "./CommandPalette";
import { Enricher } from "./Enricher";
import { ArtImage, artFor } from "./NotebookArt";
import { PopQuiz } from "./PopQuiz";
import { PushSync } from "./PushSync";
import { Spinner } from "./ui";

/** The Linkly mark and wordmark: two ideas, linked inside a precision obsidian-indigo squircle. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("ui inline-flex items-center gap-2.5 text-[1.0625rem] font-bold tracking-[-0.03em] text-text", className)}>
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden className="shrink-0">
        <rect width="26" height="26" rx="7.5" fill="#121420" />
        <rect x="0.5" y="0.5" width="25" height="25" rx="7" stroke="rgba(124, 102, 220, 0.48)" />
        <path d="M9.25 16.75L16.75 9.25" stroke="rgba(244, 245, 248, 0.72)" strokeWidth="1.85" strokeLinecap="round" />
        <circle cx="8.75" cy="17.25" r="3.1" fill="#8b76f6" />
        <circle cx="8.75" cy="17.25" r="1.35" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="17.25" cy="8.75" r="3.1" fill="#10b981" />
        <circle cx="17.25" cy="8.75" r="1.35" fill="#ffffff" fillOpacity="0.85" />
      </svg>
      <span>Linkly</span>
    </span>
  );
}

/** The student, as an initial in an electric-indigo badge. Opens their progress. */
export function Avatar({ className }: { className?: string }) {
  const { profile } = useLinkly();
  const initial = (profile.displayName?.trim()[0] ?? "Y").toUpperCase();
  return (
    <Link
      href="/study"
      aria-label="Your progress"
      className={cn(
        "mono flex size-9 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-accent-soft text-[0.8125rem] font-bold text-accent shadow-[inset_0_1px_0_var(--border-glow)] transition-all hover:border-accent hover:brightness-110",
        className,
      )}
    >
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
      className={cn(
        "mono inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 text-[0.8125rem] font-semibold tabular-nums text-text transition-colors hover:border-border-strong hover:bg-surface-2",
        className,
      )}
    >
      <Flame className={cn("size-3.5", today ? "fill-flame text-flame" : "text-muted")} strokeWidth={2} aria-hidden />
      {streak}
    </Link>
  );
}

/** The level and how far to the next one, as a thin precision bar (Progress). */
export function LevelBar({ className, compact }: { className?: string; compact?: boolean }) {
  const { profile } = useLinkly();
  const lv = levelInfo(profile.xp);
  return (
    <Link
      href="/study"
      className={cn("ui group block min-w-0", className)}
      aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} points to the next level`}
    >
      <span className="flex items-baseline justify-between gap-2 text-[0.75rem]">
        <span className="font-semibold text-text group-hover:text-accent transition-colors">Level {lv.level}</span>
        {!compact && (
          <span className="mono tabular-nums text-muted">
            {lv.into} / {lv.need} XP
          </span>
        )}
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-3">
        <span
          className="block h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${Math.max(4, Math.round(lv.progress * 100))}%` }}
        />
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

/** Luminous counter pill for waiting reviews. */
function DueCount({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cn(
        "mono flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-semibold tabular-nums text-on-accent shadow-[0_0_12px_var(--accent-glow)]",
        className,
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

/**
 * App chrome.
 * Wide screens: precision sidebar with Logo, ⌘K search bar, New notes CTA, Home/Review/Talk, subject-emblem notebooks, and user dock.
 * Phones & tablets: sleek frosted header and floating glass bottom dock.
 * `focus` removes all chrome (answering screens, the editor); `wide` gives the whole width; `narrow` keeps a reading column;
 * `immersive` fills the screen between the bars, with no top bar on phones.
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const due = ready ? practiceCounts(notebooks, profile).due : 0;

  // The reading voice is a setting; speak() is called from many places, so it learns the choice here.
  useEffect(() => {
    setReadVoice(profile.readVoice, profile.readVoiceId);
    const t = setTimeout(prepareNaturalVoice, 4000);
    return () => clearTimeout(t);
  }, [profile.readVoice, profile.readVoiceId]);

  useEffect(() => setEffects(profile.effects), [profile.effects]);

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  const shown = ready && (profile.ageConfirmed || !requireOnboarded);

  const navRow = (active: boolean) =>
    cn(
      "group relative flex items-center gap-2.5 rounded-xl px-2.5 transition-all duration-150",
      active
        ? "border border-border bg-surface font-semibold text-text shadow-[var(--shadow)]"
        : "border border-transparent font-medium text-text-2 hover:bg-surface/65 hover:text-text",
    );

  const settingsLink = (
    <Link
      href="/settings"
      aria-label="Settings"
      aria-current={pathname === "/settings" ? "page" : undefined}
      className={cn(
        "flex size-8.5 shrink-0 items-center justify-center rounded-lg border transition-colors",
        pathname === "/settings"
          ? "border-border-strong bg-surface text-text shadow-[var(--shadow)]"
          : "border-transparent text-text-2 hover:border-border hover:bg-surface hover:text-text",
      )}
    >
      <Settings className="size-4" strokeWidth={1.85} aria-hidden />
    </Link>
  );

  return (
    <div className={cn("flex flex-col", immersive ? "h-dvh overflow-hidden" : "min-h-dvh", !focus && "lg:pl-64")}>
      <PushSync />
      <Enricher />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} isFocusMode={focus} />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-border-strong focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      {/* Wide screens: Linear / Raycast precision sidebar */}
      {!focus && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-side px-3.5 pb-3.5 pt-5 lg:flex">
          <div className="mb-4 flex items-center justify-between px-1.5">
            <Link href="/home" aria-label="Linkly home" className="inline-flex items-center">
              <Logo />
            </Link>
            <span className="mono rounded-md border border-border bg-surface px-1.5 py-0.5 text-[0.625rem] font-medium uppercase tracking-wider text-muted">
              Beta
            </span>
          </div>

          {/* ⌘K Command Trigger */}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or jump to command"
            className="ui mb-2.5 flex h-9 w-full shrink-0 items-center gap-2 rounded-xl border border-border bg-surface/80 px-2.5 text-[0.8125rem] text-muted shadow-[inset_0_1px_0_var(--border-glow)] transition-colors hover:border-border-strong hover:bg-surface hover:text-text-2"
          >
            <Search className="size-3.5 shrink-0 text-muted" strokeWidth={2} aria-hidden />
            <span className="truncate">Search or jump…</span>
            <kbd className="kbd ml-auto shrink-0">⌘K</kbd>
          </button>

          {/* Flagship New Notes CTA */}
          <Link
            href="/new"
            className="ui btn-accent mb-5 flex h-9.5 shrink-0 items-center justify-center gap-2 rounded-xl text-[0.8125rem] font-semibold transition-all hover:brightness-105 active:scale-[0.99]"
          >
            <Plus className="size-4" strokeWidth={2.25} aria-hidden /> New notes
          </Link>

          {/* Primary Navigation */}
          <nav aria-label="Main" className="ui flex flex-col gap-0.5">
            {TABS.filter((t) => t.href !== "/new").map(({ href, label, icon: Icon, match }) => {
              // Inside a notebook it's the notebook's own row that is lit, not Home.
              const active = match(pathname) && !(href === "/home" && pathname.startsWith("/nb/"));
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(navRow(active), "h-9 text-[0.84375rem]")}
                >
                  <Icon
                    className={cn("size-4 shrink-0 transition-colors", active ? "text-accent" : "text-muted group-hover:text-text-2")}
                    strokeWidth={active ? 2.15 : 1.8}
                    aria-hidden
                  />
                  <span className="truncate">{label}</span>
                  {href === "/review" && due > 0 && <DueCount n={due} className="ml-auto" />}
                </Link>
              );
            })}
          </nav>

          {/* Notebooks List */}
          {shown && notebooks.length > 0 && (
            <nav aria-label="Notebooks" className="ui mt-6 flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="flex items-center justify-between px-2.5 pb-1.5">
                <p className="mono text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-muted">Notebooks</p>
                <span className="mono text-[0.6875rem] text-muted">{notebooks.length}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                {notebooks.slice(0, 12).map((nb) => {
                  const active = pathname.startsWith(`/nb/${nb.id}`);
                  return (
                    <Link
                      key={nb.id}
                      href={`/nb/${nb.id}`}
                      data-hue={hueOf(nb.id)}
                      aria-current={active ? "page" : undefined}
                      className={cn(navRow(active), "min-h-9 py-1.5 pl-2 pr-2.5 text-[0.8125rem] leading-snug")}
                    >
                      <span aria-hidden className="emblem-hue flex size-6 shrink-0 items-center justify-center rounded-md">
                        <ArtImage art={artFor(nb)} className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{nb.title}</span>
                    </Link>
                  );
                })}
              </div>
            </nav>
          )}

          {/* Bottom User & Telemetry Dock */}
          <div className="mt-auto border-t border-border pt-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-surface/60 p-2">
              {shown && <Avatar className="size-8" />}
              {shown && (
                <div className="min-w-0 flex-1">
                  <LevelBar compact />
                </div>
              )}
              {shown && <StreakChip className="h-7 px-2 text-[0.75rem]" />}
              {!shown && <span className="flex-1" />}
              {settingsLink}
            </div>
          </div>
        </aside>
      )}

      {/* Phones and tablets: frosted glass top bar */}
      {!focus && (
        <header className={cn("sticky top-0 z-30 border-b border-border bg-bg/80 backdrop-blur-xl lg:hidden", immersive && "hidden sm:block")}>
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4 sm:px-6">
            <Link href="/home" aria-label="Linkly home" className="mr-1 shrink-0">
              <Logo />
            </Link>
            <nav aria-label="Main" className="ui hidden flex-1 items-center gap-1 sm:flex">
              {TABS.map(({ href, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-8.5 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-semibold transition-colors",
                      active ? "border border-border bg-surface text-text shadow-[var(--shadow)]" : "text-text-2 hover:bg-surface/70 hover:text-text",
                    )}
                  >
                    <Icon className={cn("size-3.5", active && "text-accent")} strokeWidth={2} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <span className="ml-auto" />
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="flex h-8.5 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface/80 px-2.5 text-text-2 transition-colors hover:border-border-strong hover:text-text"
            >
              <Search className="size-3.5" strokeWidth={2} aria-hidden />
              <kbd className="kbd hidden sm:inline-block">⌘K</kbd>
            </button>
            {shown && <StreakChip className="hidden sm:inline-flex" />}
            {settingsLink}
            {shown && <Avatar className="size-8.5" />}
          </div>
        </header>
      )}

      <main
        id="main"
        className={cn(
          "mx-auto w-full flex-1",
          immersive
            ? "min-h-0 max-w-none pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-0"
            : wide
              ? "max-w-none"
              : cn("px-5 pt-4 sm:px-6 sm:pt-6 lg:px-12 lg:pt-10", narrow || focus ? "max-w-3xl" : "max-w-3xl lg:max-w-6xl"),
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

      {/* Phones: floating frosted-glass dock */}
      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 sm:hidden">
          <div className="glass ui flex h-15 w-full max-w-[21.5rem] items-center justify-between rounded-2xl border-border-strong px-2 shadow-[0_16px_40px_-10px_rgba(0,0,0,0.42),inset_0_1px_0_var(--border-glow)]">
            {TABS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              if (href === "/new")
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-label="Add notes"
                    aria-current={active ? "page" : undefined}
                    className="btn-accent flex size-10.5 items-center justify-center rounded-xl transition-transform active:scale-95"
                  >
                    <Plus className="size-5" strokeWidth={2.4} aria-hidden />
                  </Link>
                );
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  aria-label={label}
                  className={cn(
                    "relative flex h-10.5 items-center justify-center gap-1.5 rounded-xl text-[0.78125rem] font-semibold transition-all",
                    active
                      ? "border border-[color-mix(in_srgb,var(--accent)_32%,var(--border))] bg-accent-soft px-3.5 text-accent"
                      : "w-11 text-text-2 hover:text-text",
                  )}
                >
                  <Icon className="size-[1.1875rem]" strokeWidth={active ? 2.2 : 1.85} aria-hidden />
                  {active && <span aria-hidden>{label}</span>}
                  {href === "/review" && due > 0 && !active && (
                    <span className="absolute right-2 top-2 size-2 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" aria-hidden />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
