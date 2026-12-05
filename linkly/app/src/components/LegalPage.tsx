import Link from "next/link";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { Logo } from "@/components/AppShell";

/**
 * A long page of plain-language rules, laid out like the legal pages of Linear and Stripe and in the landing page's own look:
 * the warm page, a serif title, then each section as a row under a hairline, its title on the left and its text on the right.
 */

type SectionProps = { title: string; children: ReactNode };

/** One part of a legal page. LegalPage gives it its anchor and its place in the list beside it. */
export function LegalSection({ children }: SectionProps) {
  return <>{children}</>;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const PAGES = [
  { id: "privacy", href: "/privacy", label: "Privacy" },
  { id: "terms", href: "/terms", label: "Terms" },
] as const;

export function LegalPage({ title, updated, intro, current, children }: { title: string; updated: string; intro: ReactNode; current: "privacy" | "terms"; children: ReactNode }) {
  const sections = Children.toArray(children).filter((c): c is ReactElement<SectionProps> => isValidElement(c) && c.type === LegalSection);
  const other = PAGES.find((p) => p.id !== current)!;

  return (
    <div className="plain flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5 sm:h-20 sm:px-8">
        <Link href="/" aria-label="Mindpost home" className="flex items-center">
          <Logo />
        </Link>
        <Link href="/home" className="flex h-10 items-center rounded-full bg-primary px-5 text-[0.875rem] font-medium text-on-primary transition-colors hover:bg-primary-hover">
          Open app
        </Link>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24 pt-10 sm:px-8 sm:pt-20">
        <p className="text-[0.875rem] text-text-2">Updated {updated}</p>
        <h1 className="mt-3 text-[2.75rem] leading-[1.02] sm:text-[4.5rem]">{title}</h1>
        <div className="mt-6 max-w-[40rem] text-[1.0625rem] leading-relaxed text-text-2 sm:mt-8 sm:text-[1.1875rem] [&_strong]:font-medium [&_strong]:text-text">{intro}</div>

        <div className="mt-14 sm:mt-20">
          {sections.map((s) => {
            const id = slug(s.props.title);
            return (
              <section key={id} id={id} aria-labelledby={`${id}-h`} className="grid scroll-mt-8 gap-3 border-t border-border py-8 sm:grid-cols-[15rem_minmax(0,1fr)] sm:gap-10 sm:py-10">
                <h2 id={`${id}-h`} className="serif text-[1.5rem] leading-snug">
                  {s.props.title}
                </h2>
                <div className="max-w-[40rem] space-y-3 text-[1rem] leading-[1.75] text-text-2 sm:pt-0.5">{s.props.children}</div>
              </section>
            );
          })}
        </div>

        <p className="border-t border-border pt-8 text-[0.9375rem] text-text-2">
          See also our{" "}
          <Link href={other.href} className="font-medium text-text underline underline-offset-4 hover:text-accent">
            {other.label === "Terms" ? "Terms of use" : "Privacy policy"}
          </Link>
          .
        </p>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-[0.8125rem] text-text-2 sm:px-8">
          <span className="mr-auto">Mindpost · 18+ during the beta</span>
          {PAGES.map((p) => (
            <Link key={p.id} href={p.href} aria-current={current === p.id ? "page" : undefined} className={current === p.id ? "text-text" : "hover:text-text"}>
              {p.label}
            </Link>
          ))}
        </div>
      </footer>
    </div>
  );
}
