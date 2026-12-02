"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Flame, Home, Mic, Plus, Search, Settings, Zap } from "lucide-react";
import { setEffects } from "@/lib/fx";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey } from "@/lib/util";
import { prepareNaturalVoice, setReadVoice } from "@/lib/voice/speak";
import { levelInfo } from "@/lib/xp";
import { CommandPalette } from "./CommandPalette";
import { Enricher } from "./Enricher";
import { NotebookIcon } from "./NotebookIcon";
import { PopQuiz } from "./PopQuiz";
import { PushSync } from "./PushSync";
import { Spinner } from "./ui";

/** The Linkly mark and wordmark: two ideas, linked. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("ui inline-flex items-center gap-2 text-[1rem] font-semibold tracking-[-0.02em] text-text", className)}>
      <svg width="22" height="22" viewBox="0 0 26 26" fill="none" aria-hidden className="shrink-0">
        <rect width="26" height="26" rx="6.5" fill="var(--ink)" />
        <path d="M9 17L17 9" stroke="var(--surface)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="8.75" cy="17.25" r="3" fill="var(--surface)" />
        <circle cx="17.25" cy="8.75" r="3" fill="var(--surface)" />
      </svg>
      <span>Linkly</span>
    </span>
  );
}

/** The student, as an initial in a plain circle. Opens their progress. */
export function Avatar({ className }: { className?: string }) {
  const { profile } = useLinkly();
  const initial = (profile.displayName?.trim()[0] ?? "Y").toUpperCase();
  return (
    <Link
      href="/study"
      aria-label="Your progress"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[0.75rem] font-medium text-text transition-colors hover:bg-border-strong",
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
        "inline-flex h-8 items-center gap-1 rounded-md px-1.5 text-[0.8125rem] tabular-nums text-text-2 transition-colors hover:bg-surface-3 hover:text-text",
        className,
      )}
    >
      <Flame className={cn("size-3.5", today ? "fill-current text-text" : "text-muted")} strokeWidth={2} aria-hidden />
      {streak}
    </Link>
  );
}

/** The level, as a line of text. Opens progress. */
export function LevelLink({ className }: { className?: string }) {
  const { profile } = useLinkly();
  const lv = levelInfo(profile.xp);
  return (
    <Link
      href="/study"
      className={cn("ui min-w-0 truncate rounded-md px-1.5 py-1 text-[0.8125rem] text-text-2 transition-colors hover:bg-surface-3 hover:text-text", className)}
      aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} points to the next level`}
    >
      Level {lv.level}
    </Link>
  );
}

const TABS = [
  { href: "/home", label: "Home", icon: Home, match: (p: string) => p === "/home" || (p.startsWith("/nb/") && !p.endsWith("/ask")) },
  { href: "/review", label: "Review", icon: Zap, match: (p: string) => p.startsWith("/review") || p.startsWith("/feed") || p.startsWith("/session") || p.startsWith("/play") },
  { href: "/new", label: "Add", icon: Plus, match: (p: string) => p.startsWith("/new") },
  { href: "/talk", label: "Talk", icon: Mic, match: (p: string) => p.startsWith("/talk") || p.endsWith("/ask") },
];

/**
 * App chrome.
 * Wide screens: a quiet sidebar. Phones & tablets: a top bar and a bottom tab bar. Both always use the plain palette (.plain in globals.css).
 * `plain` gives the page itself that palette and a document-width column.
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
  plain = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
  narrow?: boolean;
  requireOnboarded?: boolean;
  focus?: boolean;
  immersive?: boolean;
  plain?: boolean;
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
      "group flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2 text-[0.8125rem] transition-colors",
      active ? "bg-surface-3 font-medium text-text" : "text-text-2 hover:bg-surface-3/60 hover:text-text",
    );

  const settingsLink = (
    <Link
      href="/settings"
      aria-label="Settings"
      aria-current={pathname === "/settings" ? "page" : undefined}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md transition-colors",
        pathname === "/settings" ? "bg-surface-3 text-text" : "text-text-2 hover:bg-surface-3 hover:text-text",
      )}
    >
      <Settings className="size-4" strokeWidth={1.75} aria-hidden />
    </Link>
  );

  return (
    <div className={cn("flex flex-col", immersive ? "h-dvh overflow-hidden" : "min-h-dvh", !focus && "lg:pl-60", plain && "plain bg-bg")}>
      <PushSync />
      <Enricher />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} isFocusMode={focus} />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-border-strong focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      {/* Wide screens: sidebar */}
      {!focus && (
        <aside className="plain ui fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-side p-2.5 lg:flex">
          <div className="mb-3 flex h-9 items-center px-2">
            <Link href="/home" aria-label="Linkly home" className="inline-flex items-center">
              <Logo />
            </Link>
            <span className="ml-2 text-[0.75rem] text-muted">Beta</span>
          </div>

          <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Search or jump to command" className={navRow(false)}>
            <Search className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            <span>Search</span>
            <span className="ml-auto text-[0.75rem] text-muted">⌘K</span>
          </button>
          <Link href="/new" aria-current={pathname.startsWith("/new") ? "page" : undefined} className={navRow(pathname.startsWith("/new"))}>
            <Plus className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            <span>New notes</span>
          </Link>

          <nav aria-label="Main" className="flex flex-col">
            {TABS.filter((t) => t.href !== "/new").map(({ href, label, icon: Icon, match }) => {
              // Inside a notebook it's the notebook's own row that is lit, not Home.
              const active = match(pathname) && !(href === "/home" && pathname.startsWith("/nb/"));
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className={navRow(active)}>
                  <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  <span className="truncate">{label}</span>
                  {href === "/review" && due > 0 && <span className="ml-auto text-[0.75rem] tabular-nums text-muted">{due > 99 ? "99+" : due}</span>}
                </Link>
              );
            })}
          </nav>

          {shown && notebooks.length > 0 && (
            <nav aria-label="Notebooks" className="mt-5 flex min-h-0 flex-1 flex-col overflow-y-auto">
              <p className="px-2 pb-1 text-[0.75rem] font-medium text-muted">Notebooks</p>
              {notebooks.slice(0, 12).map((nb) => {
                const active = pathname.startsWith(`/nb/${nb.id}`);
                return (
                  <Link key={nb.id} href={`/nb/${nb.id}`} aria-current={active ? "page" : undefined} className={navRow(active)}>
                    <NotebookIcon nb={nb} className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{nb.title}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="mt-auto flex items-center gap-1 pt-3">
            {shown && <Avatar className="mx-1" />}
            {shown && <LevelLink />}
            {shown && <StreakChip />}
            <span className="flex-1" />
            {settingsLink}
          </div>
        </aside>
      )}

      {/* Phones and tablets: top bar */}
      {!focus && (
        <header className={cn("plain sticky top-0 z-30 border-b border-border bg-bg lg:hidden", immersive && "hidden sm:block")}>
          <div className="mx-auto flex h-13 max-w-3xl items-center gap-1 px-5 sm:px-6">
            <Link href="/home" aria-label="Linkly home" className="mr-2 inline-flex shrink-0">
              <Logo />
            </Link>
            <nav aria-label="Main" className="ui hidden flex-1 items-center gap-0.5 sm:flex">
              {TABS.map(({ href, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={navRow(active)}>
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden />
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
              className="flex size-8 shrink-0 items-center justify-center rounded-md text-text-2 transition-colors hover:bg-surface-3 hover:text-text"
            >
              <Search className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
            {shown && <StreakChip />}
            {settingsLink}
            {shown && <Avatar className="ml-1" />}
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
              : cn("px-5 pt-6 sm:px-6 lg:px-12", plain ? "lg:pt-20" : "lg:pt-10", plain ? "max-w-3xl lg:max-w-[54rem]" : narrow || focus ? "max-w-3xl" : "max-w-3xl lg:max-w-6xl"),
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

      {/* Phones: tab bar */}
      {!focus && (
        <nav aria-label="Main" className="plain ui safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg sm:hidden">
          <div className="flex h-14">
            {TABS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={href === "/new" ? "Add notes" : label}
                  aria-current={active ? "page" : undefined}
                  className={cn("relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem]", active ? "font-medium text-text" : "text-text-2")}
                >
                  <span className="relative">
                    <Icon className="size-5" strokeWidth={active ? 2 : 1.6} aria-hidden />
                    {href === "/review" && due > 0 && !active && <span className="absolute -right-1 -top-0.5 size-1.5 rounded-full bg-text" aria-hidden />}
                  </span>
                  <span aria-hidden>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
