"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BookOpen, ChartNoAxesColumn, Flame, Home, Plus, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";
import { cn } from "@/lib/util";
import { Spinner } from "./ui";

/** The Linkly mark: Lin's and Ky's rings, hooked together. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 20) / 30} style={{ width: `${size / 16}rem`, height: `${(size * 20) / 30 / 16}rem` }} viewBox="0 0 30 20" aria-hidden>
      <circle cx="10" cy="10" r="6.8" fill="none" stroke="var(--lin-shade)" strokeWidth="3.4" />
      <circle cx="20" cy="10" r="6.8" fill="none" stroke="var(--ky-shade)" strokeWidth="3.4" />
      <path d="M16.1 15.6 A6.8 6.8 0 0 1 12.9 16.1" fill="none" stroke="var(--lin-shade)" strokeWidth="3.4" />
    </svg>
  );
}

/** The Linkly wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[1.5rem] font-black tracking-tight text-primary-text">linkly</span>
    </span>
  );
}

const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/session", label: "Study", icon: BookOpen },
  { href: "/new", label: "Add notes", icon: Plus },
  { href: "/metro", label: "Progress", icon: ChartNoAxesColumn },
];

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home" || pathname.startsWith("/nb/");
  return pathname.startsWith(href);
}

/**
 * App chrome. Four places, the same on every screen size: Home, Study, Add notes, Progress.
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
      <header className="sticky top-0 z-30 border-b-2 border-border bg-bg">
        <div className={cn("mx-auto flex h-16 items-center gap-2 px-4 sm:px-8 xl:px-12", wide ? "max-w-none" : "max-w-none")}>
          <Link href="/home" className="mr-4" aria-label="Linkly home">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href === "/session" ? `/session?min=${minutes}` : href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-full border-2 px-4 text-[0.9375rem] font-extrabold transition-colors",
                    active ? "border-primary/40 bg-primary-soft text-primary-text" : "border-transparent text-text-2 hover:bg-surface-2 hover:text-text",
                  )}
                >
                  <Icon className="size-[1.125rem]" strokeWidth={2.5} aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <span
              className={cn("flex h-10 items-center gap-1 px-2 text-lg font-black tabular-nums", streak ? "text-[#C2410C] dark:text-[#FF9A5C]" : "text-muted")}
              title={`${streak}-day streak`}
              aria-label={`${streak} day streak`}
            >
              <Flame className={cn("size-6", streak > 0 ? "fill-[#FF8A3D] text-[#FF8A3D]" : "")} aria-hidden />
              {streak}
            </span>
            {mode === "guest" ? (
              <Link href="/login" className="flex h-10 items-center rounded-full px-3 text-[0.9375rem] font-extrabold text-primary-text hover:bg-primary-soft">
                Sign in
              </Link>
            ) : null}
            <Link href="/settings" className="flex size-10 items-center justify-center rounded-full text-text-2 hover:bg-surface-2 hover:text-text" aria-label="Settings">
              <Settings className="size-[1.375rem]" strokeWidth={2.4} aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={cn("mx-auto w-full flex-1", wide ? "max-w-none" : "max-w-none px-4 py-6 sm:px-8 sm:py-8 xl:px-12", !focus && !wide && "pb-32 sm:pb-8")}>
        {ready && (profile.ageConfirmed || !requireOnboarded) ? (
          children
        ) : (
          <div className="flex h-64 items-center justify-center text-text-2">
            <Spinner />
          </div>
        )}
      </main>
      {!focus && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-border bg-bg sm:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          <div className="mx-auto grid h-[4.5rem] max-w-md grid-cols-4 gap-1 px-3 py-2">
            <TabLink href="/home" label="Home" active={isActive(pathname, "/home")} tone="green" icon={<Home className="size-6" strokeWidth={2.6} aria-hidden />} />
            <TabLink href={`/session?min=${minutes}`} label="Study" active={pathname === "/session"} tone="blue" icon={<BookOpen className="size-6" strokeWidth={2.6} aria-hidden />} />
            <TabLink href="/new" label="Add notes" active={pathname === "/new"} tone="purple" icon={<Plus className="size-6" strokeWidth={3} aria-hidden />} />
            <TabLink href="/metro" label="Progress" active={isActive(pathname, "/metro")} tone="orange" icon={<ChartNoAxesColumn className="size-6" strokeWidth={2.6} aria-hidden />} />
          </div>
        </nav>
      )}
    </div>
  );
}

const TONES = {
  green: { icon: "text-[var(--line-green)]", on: "border-[var(--line-green)]/40 bg-green-soft" },
  blue: { icon: "text-[var(--line-blue)]", on: "border-[var(--line-blue)]/40 bg-blue-soft" },
  orange: { icon: "text-[var(--line-orange)]", on: "border-[var(--line-orange)]/40 bg-orange-soft" },
  purple: { icon: "text-[var(--line-purple)]", on: "border-[var(--line-purple)]/40 bg-[color-mix(in_srgb,var(--line-purple)_14%,var(--surface))]" },
};

function TabLink({ href, label, active, icon, tone }: { href: string; label: string; active: boolean; icon: React.ReactNode; tone: keyof typeof TONES }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 text-[0.75rem] font-extrabold",
        active ? cn(TONES[tone].on, "text-text") : "border-transparent text-text-2",
      )}
    >
      <span className={TONES[tone].icon}>{icon}</span>
      {label}
    </Link>
  );
}
