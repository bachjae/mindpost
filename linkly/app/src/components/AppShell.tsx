"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, GalleryVerticalEnd, GraduationCap, Home, Mic, Plus, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { reviewCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey } from "@/lib/util";
import { prepareNaturalVoice, setReadVoice } from "@/lib/voice/speak";
import { PushSync } from "./PushSync";
import { RoundLink, Spinner } from "./ui";

/** The Linkly wordmark: set in type, nothing else. */
export function Logo({ className }: { className?: string }) {
  return <span className={cn("font-display text-[1.5rem] font-medium tracking-tight", className)}>Linkly</span>;
}

/** Days in a row, always in view. Filled once you've studied today. */
function StreakChip() {
  const { profile, ready } = useLinkly();
  if (!ready) return null;
  const streak = currentStreak(profile);
  const today = (profile.days[dayKey()]?.reviews ?? 0) > 0;
  return (
    <Link
      href="/study"
      aria-label={`${streak} day streak${today ? "" : ", not yet studied today"}`}
      className={cn("ui flex h-12 items-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-medium tabular-nums transition-colors", today ? "bg-ink text-on-primary" : "bg-surface text-text hover:bg-surface-2")}
    >
      <Flame className={cn("size-[1.125rem]", today && "fill-current")} strokeWidth={1.75} aria-hidden />
      {streak}
    </Link>
  );
}

const TABS = [
  { href: "/home", label: "Home", icon: Home, match: (p: string) => p === "/home" || (p.startsWith("/nb/") && !p.endsWith("/ask")) },
  { href: "/feed", label: "Feed", icon: GalleryVerticalEnd, match: (p: string) => p.startsWith("/feed") },
  { href: "/new", label: "Add", icon: Plus, match: (p: string) => p.startsWith("/new") },
  { href: "/study", label: "Study", icon: GraduationCap, match: (p: string) => p.startsWith("/study") || p.startsWith("/session") },
  { href: "/talk", label: "Talk", icon: Mic, match: (p: string) => p.startsWith("/talk") || p.endsWith("/ask") },
];

/**
 * App chrome, phone first: a tab bar under the thumb (Home, Feed, + Add, Study, Talk); on wide screens the same sit in the top bar.
 * `focus` removes all chrome (study sessions, the editor); `wide` gives the whole width;
 * `immersive` fills the screen between the bars (the Feed), with no top bar on phones.
 * Redirects to onboarding until age is confirmed.
 */
export function AppShell({ children, wide = false, requireOnboarded = true, focus = false, immersive = false }: { children: React.ReactNode; wide?: boolean; requireOnboarded?: boolean; focus?: boolean; immersive?: boolean }) {
  const { ready, profile, notebooks } = useLinkly();
  const pathname = usePathname();
  const router = useRouter();
  const due = ready ? reviewCounts(notebooks, profile).due : 0;

  // The reading voice is a setting; speak() is called from many places, so it learns the choice here.
  useEffect(() => {
    setReadVoice(profile.readVoice, profile.readVoiceId);
    // Once downloaded, have the natural voice ready before it's needed (after the page has settled).
    const t = setTimeout(prepareNaturalVoice, 4000);
    return () => clearTimeout(t);
  }, [profile.readVoice, profile.readVoiceId]);

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  return (
    <div className={cn("flex flex-col", immersive ? "h-dvh overflow-hidden" : "min-h-dvh")}>
      <PushSync />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Skip to content
      </a>
      {!focus && (
        <header className={cn("sticky top-0 z-30 bg-bg/90 backdrop-blur", immersive && "hidden sm:block")}>
          <div className="mx-auto flex h-[4.5rem] max-w-3xl items-center gap-2 px-4 sm:px-6">
            <Link href="/home" aria-label="Linkly home" className="mr-3">
              <Logo />
            </Link>
            <nav aria-label="Main" className="ui hidden flex-1 items-center gap-1 sm:flex">
              {TABS.map(({ href, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium transition-colors", active ? "bg-ink text-on-primary" : "text-text-2 hover:bg-surface hover:text-text")}>
                    <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <span className="ml-auto" />
            <StreakChip />
            <RoundLink href="/settings" label="Settings" active={pathname === "/settings"}>
              <Settings strokeWidth={1.5} aria-hidden />
            </RoundLink>
          </div>
        </header>
      )}
      <main
        id="main"
        className={cn(
          "mx-auto w-full flex-1",
          immersive ? "min-h-0 max-w-none pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:pb-0" : wide ? "max-w-none" : "max-w-3xl px-4 pt-3 sm:px-6 sm:pt-6",
          !wide && !immersive && (focus ? "pb-8" : "pb-32 sm:pb-12"),
        )}
      >
        {ready && (profile.ageConfirmed || !requireOnboarded) ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>
      {!focus && (
        <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-30 rounded-t-[28px] bg-surface sm:hidden">
          <div className="ui mx-auto grid h-[4.75rem] max-w-md grid-cols-5 items-center px-2">
            {TABS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              if (href === "/new")
                return (
                  <Link key={href} href={href} aria-label="Add notes" aria-current={active ? "page" : undefined} className="mx-auto flex size-14 items-center justify-center rounded-full bg-ink text-on-primary active:scale-95">
                    <Plus className="size-6" strokeWidth={2} aria-hidden />
                  </Link>
                );
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex flex-col items-center justify-center gap-1 text-[0.75rem]">
                  <span className="relative">
                    <Icon className={cn("size-6", active ? "text-text" : "text-muted")} strokeWidth={active ? 2 : 1.5} aria-hidden />
                    {href === "/study" && due > 0 && !active && (
                      <span className="absolute -right-2 -top-1.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-ink px-1 text-[0.625rem] font-semibold text-on-primary ring-2 ring-surface" aria-label={`${due} due`}>
                        {due > 99 ? "99+" : due}
                      </span>
                    )}
                  </span>
                  <span className={active ? "font-medium text-text" : "text-muted"}>{label}</span>
                  <span className={cn("size-1 rounded-full", active ? "bg-ink" : "bg-transparent")} aria-hidden />
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
