"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, GraduationCap, Home, Mic, Plus, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { reviewCounts } from "@/lib/srs";
import { cn, currentStreak, dayKey } from "@/lib/util";
import { Spinner } from "./ui";

/** The Linkly wordmark: set in type, with the red pencil's full stop. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-[1.5rem] font-bold tracking-tight", className)}>
      Linkly<span className="text-spot">.</span>
    </span>
  );
}

/** Days in a row, always in view. Lit once you've studied today. */
function StreakChip() {
  const { profile, ready } = useLinkly();
  if (!ready) return null;
  const streak = currentStreak(profile);
  const today = (profile.days[dayKey()]?.reviews ?? 0) > 0;
  return (
    <Link
      href="/study"
      aria-label={`${streak} day streak${today ? "" : ", not yet studied today"}`}
      className={cn("ui flex h-9 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-[0.875rem] font-bold tabular-nums", today ? "border-spot bg-spot-soft text-spot-text" : "border-ink/30 text-text-2")}
    >
      <Flame className={cn("size-4", today ? "fill-spot text-spot" : "")} strokeWidth={2.25} aria-hidden />
      {streak}
    </Link>
  );
}

const TABS = [
  { href: "/home", label: "Home", icon: Home, match: (p: string) => p === "/home" || (p.startsWith("/nb/") && !p.endsWith("/ask")) },
  { href: "/study", label: "Study", icon: GraduationCap, match: (p: string) => p.startsWith("/study") || p.startsWith("/session") },
  { href: "/talk", label: "Talk", icon: Mic, match: (p: string) => p.startsWith("/talk") || p.endsWith("/ask") },
  { href: "/new", label: "Add", icon: Plus, match: (p: string) => p.startsWith("/new") },
];

/**
 * App chrome, phone first: a tab bar under the thumb (Home, Study, Talk, Add); on wide screens the same four sit in the top bar.
 * `focus` removes all chrome (study sessions, the editor); `wide` gives the whole width.
 * Redirects to onboarding until age is confirmed.
 */
export function AppShell({ children, wide = false, requireOnboarded = true, focus = false }: { children: React.ReactNode; wide?: boolean; requireOnboarded?: boolean; focus?: boolean }) {
  const { ready, profile, notebooks } = useLinkly();
  const pathname = usePathname();
  const router = useRouter();
  const due = ready ? reviewCounts(notebooks, profile).due : 0;

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      {!focus && (
        <header className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4 sm:px-6">
            <Link href="/home" aria-label="Linkly home" className="mr-2">
              <Logo />
            </Link>
            <nav aria-label="Main" className="ui hidden flex-1 items-center gap-1 sm:flex">
              {TABS.map(({ href, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex h-10 items-center gap-2 rounded-full px-3.5 text-[0.875rem] font-semibold", active ? "bg-ink text-on-primary" : "text-text-2 hover:bg-surface-2 hover:text-text")}>
                    <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <span className="ml-auto" />
            <StreakChip />
            <Link href="/settings" aria-label="Settings" aria-current={pathname === "/settings" ? "page" : undefined} className={cn("flex size-11 items-center justify-center rounded-full hover:bg-surface-2", pathname === "/settings" ? "bg-surface-2 text-text" : "text-text-2")}>
              <Settings className="size-[1.375rem]" strokeWidth={1.5} aria-hidden />
            </Link>
          </div>
        </header>
      )}
      <main id="main" className={cn("mx-auto w-full flex-1", wide ? "max-w-none" : "max-w-3xl px-4 pt-5 sm:px-6 sm:pt-8", !wide && (focus ? "pb-8" : "pb-28 sm:pb-12"))}>
        {ready && (profile.ageConfirmed || !requireOnboarded) ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>
      {!focus && (
        <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-ink bg-bg/95 backdrop-blur sm:hidden">
          <div className="ui mx-auto grid h-16 max-w-md grid-cols-4 px-2">
            {TABS.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold">
                  <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors", active ? "bg-ink text-on-primary" : "text-text-2")}>
                    <Icon className="size-[1.375rem]" strokeWidth={active ? 2 : 1.5} aria-hidden />
                    {href === "/study" && due > 0 && !active && (
                      <span className="absolute -right-0.5 -top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-spot px-1 text-[0.625rem] font-bold text-on-spot ring-2 ring-bg" aria-label={`${due} due`}>
                        {due > 99 ? "99+" : due}
                      </span>
                    )}
                  </span>
                  <span className={active ? "font-bold text-text" : "text-text-2"}>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
