"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Flame, Home, Plus, Sparkles, Settings } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { currentStreak } from "@/lib/util";
import { cn } from "@/lib/util";
import { Lin } from "./Lin";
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
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur">
        <div className={cn("mx-auto flex h-14 items-center gap-2 px-4", wide ? "max-w-none" : "max-w-6xl")}>
          <Link href="/home" className="mr-2 flex items-center gap-2 font-display text-xl font-bold" aria-label="Linkly home">
            <Lin size={30} />
            <span className="hidden sm:inline">Linkly</span>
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
                    "flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors",
                    active ? "bg-primary-soft text-primary" : "text-text-2 hover:bg-surface-2",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  <span className={href === "/new" ? "hidden sm:inline" : "hidden md:inline"}>{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span
              className={cn("flex h-9 items-center gap-1 rounded-full px-3 text-sm font-extrabold", streak ? "bg-amber-soft text-amber" : "bg-surface-2 text-muted")}
              title={`${streak}-day streak`}
              aria-label={`${streak} day streak`}
            >
              <Flame className="size-4" aria-hidden />
              {streak}
            </span>
            {mode === "guest" ? (
              <Link href="/login" className="h-9 rounded-full border border-border bg-surface px-3.5 text-sm font-bold leading-9 hover:bg-surface-2">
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
        {ready ? (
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
