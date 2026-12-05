"use client";
import Link from "next/link";
import { Plus } from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { setEffects } from "@/lib/fx";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey } from "@/lib/util";
import { prepareNaturalVoice, setReadVoice } from "@/lib/voice/speak";
import { levelInfo } from "@/lib/xp";
import { CommandPalette } from "./CommandPalette";
import { Enricher } from "./Enricher";
import { Art3D, hueFor } from "./Art3D";
import { Icon3D, type Icon3DName } from "./Icon3D";
import { artFor } from "./NotebookArt";
import { PopQuiz } from "./PopQuiz";
import { PushSync } from "./PushSync";
import { Skeleton } from "./ui";

/** The Mindpost mark and wordmark: a note that stays put. */
export function Logo({ className, mark = false }: { className?: string; mark?: boolean }) {
  return (
    <span className={cn("ui inline-flex items-center gap-2 text-[1rem] font-semibold tracking-[-0.02em] text-text", className)}>
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="9.5" fill="#1f3a2e" />
        <path d="M11 8h10a3 3 0 0 1 3 3v7.2L18.2 24H11a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3Z" fill="#f8f3ea" />
        <path d="M24 18.2 18.2 24v-3.3a2.5 2.5 0 0 1 2.5-2.5Z" fill="#f58b4c" />
        <path d="M12 12.8h8M12 16.6h4.6" stroke="#1f3a2e" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {!mark && <span>Mindpost</span>}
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
        "flex size-7 shrink-0 items-center justify-center rounded-full bg-surface text-[0.8125rem] font-medium text-text shadow-[var(--shadow)] transition-colors hover:bg-border-strong",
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
      className={cn("inline-flex h-8 items-center gap-1 rounded-md px-1.5 text-[0.8125rem] tabular-nums text-text-2 transition-colors hover:bg-surface-3 hover:text-text", className)}
    >
      <Icon3D name="flame" className={cn("size-5", !today && "opacity-55 grayscale")} />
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

function Count({ n }: { n: number }) {
  return <span className="ml-auto rounded-full bg-[var(--badge)] px-2 py-0.5 text-[0.8125rem] font-semibold leading-[1.15rem] tabular-nums text-[var(--badge-text)]">{n > 99 ? "99+" : n}</span>;
}

const TABS: { href: string; label: string; icon: Icon3DName; match: (p: string) => boolean }[] = [
  { href: "/home", label: "Home", icon: "home", match: (p: string) => p === "/home" || (p.startsWith("/nb/") && !p.endsWith("/ask")) },
  { href: "/review", label: "Review", icon: "bolt", match: (p: string) => p.startsWith("/review") || p.startsWith("/feed") || p.startsWith("/session") || p.startsWith("/play") },
  { href: "/new", label: "Add", icon: "plus", match: (p: string) => p.startsWith("/new") },
  { href: "/talk", label: "Talk", icon: "mic", match: (p: string) => p.startsWith("/talk") || p.endsWith("/ask") },
];

/**
 * App chrome.
 * Wide screens: a quiet sidebar. Phones & tablets: a top bar and a bottom tab bar. Everything uses the plain palette (.plain in globals.css).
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
  const level = levelInfo(profile.xp);
  const due = ready ? practiceCounts(notebooks, profile).waiting : 0;
  const talking = pathname.startsWith("/talk") || pathname.endsWith("/ask");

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
      "group flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[0.875rem] transition-colors",
      active ? "bg-surface font-semibold text-text shadow-[var(--shadow)]" : "font-medium text-text-2 hover:bg-[var(--track)] hover:text-text",
    );

  const settingsLink = (
    <Link
      href="/settings"
      aria-label="Settings"
      aria-current={pathname === "/settings" ? "page" : undefined}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full transition-colors",
        pathname === "/settings" ? "bg-surface-3 text-text" : "text-text-2 hover:bg-surface-3 hover:text-text",
      )}
    >
      <Icon3D name="gear" className="size-6" />
    </Link>
  );

  return (
    <div className={cn("flex flex-col", immersive ? "h-dvh overflow-hidden" : "min-h-dvh", !focus && "lg:pl-[17.25rem]", "plain overflow-x-clip bg-bg")}>
      <PushSync />
      <Enricher />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} isFocusMode={focus} />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-border-strong focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      {/* What the glass sidebar sits on */}
      {!focus && (
        <div aria-hidden className="plain pointer-events-none fixed inset-y-3 left-3 z-0 hidden w-64 overflow-hidden rounded-[1.5rem] lg:block">
          <span className="disc -left-20 -top-24 size-56 bg-[var(--pop-4)]" />
          <span className="disc -bottom-28 left-20 size-64 bg-[var(--pop-3)]" />
        </div>
      )}

      {/* Wide screens: sidebar */}
      {!focus && (
        <aside className="plain ui fixed inset-y-3 left-3 z-30 hidden w-64 flex-col rounded-[1.5rem] frost p-3 lg:flex">
          <div className="flex h-11 shrink-0 items-center px-2">
            <Link href="/home" aria-label="Mindpost home" className="inline-flex items-center">
              <Logo className="text-[1.125rem]" />
            </Link>
            <span className="ml-auto text-[0.8125rem] text-muted">Beta</span>
          </div>

          <div className="mt-3 flex shrink-0 gap-2 tiny:mt-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search or jump to command"
              className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-[var(--track)] px-3 text-[0.875rem] text-text-2 transition-colors hover:bg-surface"
            >
              <Icon3D name="search" className="size-5" />
              Search
              <kbd className="ml-auto font-sans text-[0.8125rem] text-muted">⌘K</kbd>
            </button>
            <Link
              href="/new"
              aria-label="New notes"
              title="New notes"
              aria-current={pathname.startsWith("/new") ? "page" : undefined}
              className="press flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text transition-colors hover:border-border-strong"
            >
              <Plus weight="bold" className="size-4" aria-hidden />
            </Link>
          </div>

          <nav aria-label="Main" className="mt-4 flex shrink-0 flex-col gap-1 tiny:mt-2.5 tiny:gap-0">
            {TABS.filter((t) => t.href !== "/new").map(({ href, label, icon, match }) => {
              // Inside a notebook it's the notebook's own row that is lit, not Home.
              // On a notebook, its own row below is the one that lights up.
              const active = match(pathname) && !pathname.startsWith("/nb/");
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className={navRow(active)}>
                  <Icon3D name={icon} className="size-7" />
                  <span className="truncate">{label}</span>
                  {href === "/review" && due > 0 && <Count n={due} />}
                </Link>
              );
            })}
          </nav>

          {shown && notebooks.length > 0 && (
            <nav aria-label="Notebooks" className="mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto border-t border-border pt-4 tiny:mt-2.5 tiny:gap-0.5 tiny:pt-2.5">
              <p className="px-3 pb-1 text-[0.8125rem] font-medium text-muted tiny:pb-0.5">Notebooks</p>
              {notebooks.slice(0, 12).map((nb) => {
                const active = pathname.startsWith(`/nb/${nb.id}`);
                return (
                  <Link key={nb.id} href={`/nb/${nb.id}`} aria-current={active ? "page" : undefined} className={cn(navRow(active), "h-11 gap-2.5 px-1.5!")}>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-[0.625rem]" style={{ background: `var(--tint-${hueFor(nb)})` }}>
                      <Art3D name={artFor(nb)} className="size-7" />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{nb.title}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {shown && (
            <div className="mt-auto shrink-0 pt-3 tiny:pt-2">
              <div className="rounded-2xl bg-surface p-2.5 shadow-[var(--shadow)]">
                <div className="flex items-center gap-2">
                  <Avatar className="size-9 bg-[var(--deep)]! text-[0.875rem] text-[var(--cream)]! hover:bg-[var(--deep-2)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate px-1.5 text-[0.875rem] font-semibold leading-tight">{profile.displayName?.trim() || "You"}</span>
                    <LevelLink className="block py-0" />
                  </span>
                  <StreakChip />
                  {settingsLink}
                </div>
                <div className="mx-0.5 mt-2.5 h-1.5 overflow-hidden rounded-full bg-border-strong/50" aria-hidden>
                  <div className="h-full rounded-full bg-[var(--orange)]" style={{ width: `${Math.max(4, (level.into / level.need) * 100)}%` }} />
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Phones and tablets: no bar, just two pieces of glass floating over the page */}
      {!focus && (
        <header className={cn("plain pointer-events-none sticky top-0 z-30 bg-transparent! lg:hidden", immersive && "hidden sm:block")}>
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pt-3 sm:px-6">
            <Link href="/home" aria-label="Mindpost home" className="frost dock pointer-events-auto inline-flex size-12 shrink-0 items-center justify-center rounded-full">
              <Logo mark />
            </Link>
            <nav aria-label="Main" className="ui frost dock pointer-events-auto hidden h-12 items-center gap-0.5 rounded-full px-1.5 sm:flex">
              {TABS.map(({ href, label, icon, match }) => {
                const active = match(pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(navRow(active), "h-9 gap-2 rounded-full pl-2 pr-3.5")}>
                    <Icon3D name={icon} className="size-6" />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <div className="frost dock pointer-events-auto ml-auto flex h-12 items-center gap-0.5 rounded-full px-1.5">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open command palette"
                className="flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-3"
              >
                <Icon3D name="search" className="size-6" />
              </button>
              {shown && <StreakChip />}
              {settingsLink}
              {shown && <Avatar className="ml-1 size-9 bg-[var(--deep)]! text-[var(--cream)]!" />}
            </div>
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
              : cn("px-5 pt-4 sm:px-6 lg:px-12 lg:pt-8", narrow || focus ? "max-w-3xl" : "max-w-3xl lg:max-w-[64rem]"),
          !wide && !immersive && (focus ? "pb-8" : "pb-28 sm:pb-10"),
        )}
      >
        {shown ? children : <Skeleton kind={immersive || focus ? "session" : "page"} />}
      </main>

      {!focus && shown && <PopQuiz />}

      {/* Phones: one floating pill, the AI button at its end */}
      {!focus && (
        <nav aria-label="Main" className="plain ui pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex items-center justify-center gap-2.5 px-4 sm:hidden">
          <div className="pointer-events-auto flex h-15 items-center gap-1 rounded-full frost dock px-1.5">
            {TABS.filter((t) => t.href !== "/talk").map(({ href, label, icon, match }) => {
              const active = match(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={href === "/new" ? "Add notes" : href === "/review" && due > 0 ? `Review, ${due} to practice` : label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center justify-center gap-2 rounded-full text-[0.875rem] font-medium transition-colors",
                    active ? "bg-surface pl-2.5 pr-4 font-semibold text-text shadow-[var(--shadow)]" : "w-14 text-text-2",
                  )}
                >
                  <span className="relative flex">
                    <Icon3D name={icon} className="size-8" />
                    {href === "/review" && due > 0 && !active && <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-[var(--orange)]" aria-hidden />}
                  </span>
                  {active && <span aria-hidden>{label}</span>}
                </Link>
              );
            })}
            {/* On a Talk screen the composer has its own dark mic, so here the button turns into the same white tab as the rest. */}
            <Link
              href="/talk"
              aria-label="Talk"
              aria-current={talking ? "page" : undefined}
              className={cn(
                "ml-1 flex h-12 items-center justify-center gap-2 rounded-full text-[0.875rem] font-semibold transition-colors",
                talking ? "bg-surface pl-2.5 pr-4 text-text shadow-[var(--shadow)]" : "w-12 bg-[var(--deep)]",
              )}
            >
              <Icon3D name="mic" className="size-8" />
              {talking && <span aria-hidden>Talk</span>}
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
