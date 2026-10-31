"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, Home, Plus, Route, Settings, TrainFront } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";
import { cn } from "@/lib/util";
import { Spinner } from "./ui";

/** The Linkly wordmark: a line bullet and the name. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-ink text-[17px] font-black text-bg">
        L
      </span>
      <span className="text-[22px] font-black tracking-tight">Linkly</span>
    </span>
  );
}

const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/metro", label: "Metro", icon: Route },
];

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home" || pathname.startsWith("/nb/");
  return pathname.startsWith(href);
}

/**
 * App chrome. Three places: Home (study + notebooks), a notebook, and the Metro map.
 * Phones get a bottom bar; `focus` hides it during sessions, lessons, chat and the map.
 * Redirects to onboarding until age is confirmed.
 */
export function AppShell({
  children,
  wide = false,
  requireOnboarded = true,
  focus = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
  requireOnboarded?: boolean;
  focus?: boolean;
}) {
  const { ready, profile, mode } = useLinkly();
  const pathname = usePathname();
  const router = useRouter();
  const streak = currentStreak(profile);
  const minutes = profile.sessionMinutes ?? 15;

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b-4 border-ink bg-bg">
        <div className={cn("mx-auto flex h-16 items-center gap-2 px-4", wide ? "max-w-none" : "max-w-6xl")}>
          <Link href="/home" className="mr-4" aria-label="Linkly home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden h-full items-stretch gap-1 sm:flex">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 border-b-4 px-3 pt-1 text-sm font-extrabold uppercase tracking-wide transition-colors",
                    active ? "border-primary text-text" : "border-transparent text-text-2 hover:text-text",
                  )}
                  style={{ marginBottom: -4 }}
                >
                  <Icon className="size-[18px]" aria-hidden />
                  {label}
                </Link>
              );
            })}
            <Link
              href="/new"
              aria-current={pathname === "/new" ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 border-b-4 px-3 pt-1 text-sm font-extrabold uppercase tracking-wide transition-colors",
                pathname === "/new" ? "border-primary text-text" : "border-transparent text-text-2 hover:text-text",
              )}
              style={{ marginBottom: -4 }}
            >
              <Plus className="size-[18px]" aria-hidden />
              New notebook
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span
              className={cn("flex h-10 items-center gap-1.5 px-2 font-mono text-sm font-bold tabular-nums", streak ? "text-text" : "text-muted")}
              title={`${streak}-day streak`}
              aria-label={`${streak} day streak`}
            >
              <Flame className={cn("size-5", streak > 0 ? "fill-line-red text-line-red" : "")} aria-hidden />
              {streak} {streak === 1 ? "DAY" : "DAYS"}
            </span>
            {mode === "guest" ? (
              <Link href="/login" className="flex h-10 items-center px-3 text-sm font-extrabold text-primary hover:underline">
                Sign in
              </Link>
            ) : null}
            <Link href="/settings" className="flex size-10 items-center justify-center text-text-2 hover:text-text" aria-label="Settings">
              <Settings className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={cn("mx-auto w-full flex-1", wide ? "max-w-none" : "max-w-6xl px-4 py-6 sm:py-8", !focus && !wide && "pb-28 sm:pb-8")}>
        {ready && (profile.ageConfirmed || !requireOnboarded) ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>
      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t-4 border-ink bg-bg sm:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          <div className="mx-auto grid h-16 max-w-md grid-cols-3">
            <TabLink href="/home" label="Home" active={isActive(pathname, "/home")} icon={<Home className="size-6" aria-hidden />} />
            <Link
              href={`/session?min=${minutes}`}
              className="flex flex-col items-center justify-center gap-0.5 bg-primary text-[11px] font-black uppercase tracking-wide text-on-primary"
              aria-label={`Study for ${minutes} minutes`}
            >
              <TrainFront className="size-6" aria-hidden />
              Study {minutes}m
            </Link>
            <TabLink href="/metro" label="Metro" active={isActive(pathname, "/metro")} icon={<Route className="size-6" aria-hidden />} />
          </div>
        </nav>
      )}
    </div>
  );
}

function TabLink({ href, label, active, icon }: { href: string; label: string; active: boolean; icon: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("flex flex-col items-center justify-center gap-0.5 text-[11px] font-black uppercase tracking-wide", active ? "text-text shadow-[inset_0_-4px_0_var(--primary)]" : "text-text-2")}
    >
      {icon}
      {label}
    </Link>
  );
}
