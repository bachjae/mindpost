import Link from "next/link";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { Logo } from "@/components/AppShell";

/**
 * A long page of plain-language rules, laid out like a documentation page (after shadcn/ui's docs):
 * the text on one sheet of paper, an "On this page" list beside it on wide screens.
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

  return (
    <div className="plain min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="Mindpost home" className="flex items-center">
            <Logo />
          </Link>
          <nav aria-label="Legal" className="flex h-full items-stretch gap-6 text-[0.875rem]">
            {PAGES.map((p) => (
              <Link
                key={p.id}
                href={p.href}
                aria-current={current === p.id ? "page" : undefined}
                className={
                  current === p.id
                    ? "relative flex items-center font-medium text-text after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-text"
                    : "flex items-center text-text-2 transition-colors hover:text-text"
                }
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-14">
        <article className="rounded-2xl border border-border bg-surface px-6 py-9 sm:px-12 sm:py-12">
          <p className="text-[0.8125rem] text-muted">Legal · Updated {updated}</p>
          <h1 className="mt-3 text-[2.25rem] leading-[1.1] sm:text-[2.75rem]">{title}</h1>
          <div className="mt-6 flex gap-3 rounded-xl bg-[var(--bg)] px-4 py-3.5 text-[0.9375rem] leading-6 text-text-2">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--orange)]" />
            <div>{intro}</div>
          </div>

          <div className="mt-4">
            {sections.map((s) => {
              const id = slug(s.props.title);
              return (
                <section key={id} id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 pt-9">
                  <h2 id={`${id}-h`} className="ui text-[1.125rem] font-semibold tracking-[-0.01em] text-text">
                    {s.props.title}
                  </h2>
                  <div className="legal-body mt-2.5 max-w-[65ch] space-y-3 text-[0.9375rem] leading-7 text-text-2">{s.props.children}</div>
                </section>
              );
            })}
          </div>
        </article>

        <nav aria-label="On this page" className="max-lg:hidden">
          <div className="sticky top-24">
            <p className="text-[0.8125rem] font-medium text-text">On this page</p>
            <ul className="mt-3 border-l border-border">
              {sections.map((s) => (
                <li key={s.props.title}>
                  <a
                    href={`#${slug(s.props.title)}`}
                    className="-ml-px block border-l border-transparent py-1 pl-3.5 text-[0.8125rem] leading-5 text-text-2 transition-colors hover:border-text hover:text-text"
                  >
                    {s.props.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </main>
    </div>
  );
}
