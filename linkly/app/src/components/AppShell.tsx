"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, Home, Plus, Sparkles, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";
import { cn } from "@/lib/util";
import { Lin } from "./Lin";
import { Squiggle } from "./Doodles";
import { Spinner } from "./ui";

const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/sky", label: "Sky", icon: Sparkles },
  { href: "/new", label: "New notebook", icon: Plus },
];

/** App chrome for signed-in or guest users. Redirects to onboarding until age is confirmed. */
export function AppShell({ children, wide = false, requireOnboarded = true }: { children: React.ReactNode; wide?: boolean; requireOnboarded?: boolean }) {
  const { ready, profile, mode } = useLinkly();
  const pathname = usePathname();
  const router = useRouter();
  const streak = currentStreak(profile);

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b-2 border-dashed border-ink-soft/30 bg-bg/90 backdrop-blur">
        <div className={cn("mx-auto flex h-14 items-center gap-2 px-4", wide ? "max-w-none" : "max-w-6xl")}>
          <Link href="/home" className="group mr-2 flex items-center gap-2 font-display text-2xl font-bold" aria-label="Linkly home">
            <Lin size={32} className="transition-transform group-hover:-rotate-6" />
            <span className="relative hidden sm:inline">
              Linkly
              <Squiggle className="absolute -bottom-1.5 left-0 h-2 w-full" />
            </span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/home" && pathname.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-extrabold transition-colors",
                    active ? "text-text" : "text-text-2 hover:bg-surface-2 hover:text-text",
                  )}
                >
                  <Icon className={cn("size-4", active && "text-primary")} aria-hidden />
                  <span className={cn(href === "/new" ? "hidden sm:inline" : "hidden md:inline", active && "marker")}>{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span
              className={cn(
                "flex h-9 rotate-2 items-center gap-1 rounded-lg border-2 px-2.5 text-sm font-extrabold",
                streak ? "border-ink bg-gold text-navy shadow-[2px_2px_0_var(--ink)]" : "border-dashed border-border text-muted",
              )}
              title={`${streak}-day streak`}
              aria-label={`${streak} day streak`}
            >
              <Flame className="size-4" aria-hidden />
              {streak}
            </span>
            {mode === "guest" ? (
              <Link href="/login" className="btn-ink h-9 rounded-xl bg-surface px-3.5 text-sm font-extrabold leading-[32px]">
                Sign in
              </Link>
            ) : null}
            <Link href="/settings" className="flex size-9 items-center justify-center rounded-full text-text-2 hover:bg-surface-2" aria-label="Settings">
              <Settings className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={cn("mx-auto w-full flex-1 px-4 py-6", wide ? "max-w-none p-0" : "max-w-6xl")}>
        {ready && (profile.ageConfirmed || !requireOnboarded) ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>
    </div>
  );
}
