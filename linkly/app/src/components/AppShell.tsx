"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";
import { Spinner } from "./ui";

/** The Linkly wordmark: set in type, nothing else. */
export function Logo({ className }: { className?: string }) {
  return <span className={cn("font-display text-[1.25rem] font-bold tracking-tight", className)}>Linkly</span>;
}

const NAV = [
  { href: "/home", label: "Library" },
  { href: "/session", label: "Review" },
  { href: "/new", label: "New notebook" },
];

function isActive(pathname: string, href: string) {
  if (href === "/home") return pathname === "/home" || pathname.startsWith("/nb/");
  return pathname.startsWith(href);
}

/**
 * App chrome: one quiet line of navigation over a page.
 * `focus` drops the navigation during study sessions; `wide` gives the whole width (connection editor).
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

  useEffect(() => {
    if (ready && requireOnboarded && !profile.ageConfirmed) router.replace("/onboarding");
  }, [ready, requireOnboarded, profile.ageConfirmed, router]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="border-b border-border bg-bg">
        <div className={cn("mx-auto flex h-14 items-center gap-6 px-5 sm:px-8", !wide && "max-w-5xl")}>
          <Link href="/home" aria-label="Linkly home">
            <Logo />
          </Link>
          {!focus && (
            <nav aria-label="Main" className="ui flex min-w-0 flex-1 items-center gap-5 overflow-x-auto text-[0.875rem] [scrollbar-width:none]">
              {NAV.map(({ href, label }) => {
                const active = isActive(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn("whitespace-nowrap py-1", active ? "font-medium text-text underline decoration-[1.5px] underline-offset-[6px]" : "text-text-2 hover:text-text")}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className="ui ml-auto flex items-center gap-5 text-[0.875rem] text-text-2">
            {focus ? (
              <Link href="/home" className="hover:text-text">
                Close
              </Link>
            ) : (
              <>
                {mode === "guest" && (
                  <Link href="/login" className="hidden hover:text-text sm:inline">
                    Sign in
                  </Link>
                )}
                <Link href="/settings" aria-current={pathname === "/settings" ? "page" : undefined} className={cn("hover:text-text", pathname === "/settings" && "text-text")}>
                  Settings
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" className={cn("mx-auto w-full flex-1", wide ? "max-w-none" : "max-w-5xl px-5 py-8 sm:px-8 sm:py-12")}>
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
