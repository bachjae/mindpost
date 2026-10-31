"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, Home, Play, Plus, Sparkles, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";
import { cn } from "@/lib/util";
import { Lin } from "./Lin";
import { Spinner } from "./ui";

const NAV = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/sky", label: "Sky", icon: Sparkles },
];

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home" || pathname.startsWith("/nb/");
  return pathname.startsWith(href);
}

/**
 * App chrome. Three places: Home (study + notebooks), a notebook, and the Sky.
 * Phones get a bottom tab bar; `focus` hides it during sessions and lessons.
 * Redirects to onboarding until age is confirmed.
 */
export function AppShell({
  children,
  wide = false,
  requireOnboarded = true,
  focus = false,
  night = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
  requireOnboarded?: boolean;
  focus?: boolean;
  night?: boolean;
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
    <div className={cn("flex min-h-dvh flex-col", night && "night")}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className={cn("sticky top-0 z-30 border-b backdrop-blur", night ? "border-white/10 bg-[#0b1224]/80" : "border-border bg-bg/85")}>
        <div className={cn("mx-auto flex h-16 items-center gap-2 px-4", wide ? "max-w-none" : "max-w-6xl")}>
          <Link href="/home" className="mr-3 flex items-center gap-2" aria-label="Linkly home">
            <Lin size={34} />
            <span className="text-[22px] font-black tracking-tight">Linkly</span>
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-2xl px-3.5 text-sm font-extrabold transition-colors",
                    active ? "bg-primary-soft text-primary" : "text-text-2 hover:bg-surface-2 hover:text-text",
                  )}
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
                "flex h-10 items-center gap-2 rounded-2xl px-3.5 text-sm font-extrabold transition-colors",
                pathname === "/new" ? "bg-primary-soft text-primary" : "text-text-2 hover:bg-surface-2 hover:text-text",
              )}
            >
              <Plus className="size-[18px]" aria-hidden />
              New notebook
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <span
              className={cn("flex h-10 items-center gap-1 rounded-2xl px-3 text-sm font-black tabular-nums", streak ? "bg-gold-soft text-gold-deep" : "text-muted")}
              title={`${streak}-day streak`}
              aria-label={`${streak} day streak`}
            >
              <Flame className={cn("size-5", streak > 0 && "fill-gold text-gold-deep")} aria-hidden />
              {streak}
            </span>
            {mode === "guest" ? (
              <Link href="/login" className="flex h-10 items-center rounded-2xl px-3.5 text-sm font-extrabold text-primary hover:bg-primary-soft">
                Sign in
              </Link>
            ) : null}
            <Link href="/settings" className="flex size-10 items-center justify-center rounded-2xl text-text-2 hover:bg-surface-2" aria-label="Settings">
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
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur sm:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="mx-auto flex h-16 max-w-md items-center justify-around px-4">
            <TabLink href="/home" label="Home" active={isActive(pathname, "/home")} icon={<Home className="size-6" aria-hidden />} />
            <Link
              href={`/session?min=${minutes}`}
              className="btn-3d -mt-7 flex size-16 flex-col items-center justify-center rounded-full bg-primary text-on-primary [--btn-edge:var(--primary-deep)]"
              aria-label={`Study for ${minutes} minutes`}
            >
              <Play className="size-6 fill-current" aria-hidden />
              <span className="text-[11px] font-black leading-none">Study</span>
            </Link>
            <TabLink href="/sky" label="Sky" active={isActive(pathname, "/sky")} icon={<Sparkles className="size-6" aria-hidden />} />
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
      className={cn("flex w-20 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-xs font-extrabold", active ? "text-primary" : "text-text-2")}
    >
      {icon}
      {label}
    </Link>
  );
}
