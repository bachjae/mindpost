import Link from "next/link";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

/**
 * A long page of plain-language rules, laid out like a printed document:
 * a contents list down the side on wide screens, numbered sections, hairlines between them.
 * No cards and no glow: the words are the page.
 */

type SectionProps = { title: string; children: ReactNode };

/** One numbered part of a legal page. LegalPage gives it its number and its place in the contents. */
export function LegalSection({ children }: SectionProps) {
  return <>{children}</>;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function LegalPage({ title, updated, intro, current, children }: { title: string; updated: string; intro: ReactNode; current: "privacy" | "terms"; children: ReactNode }) {
  const sections = Children.toArray(children).filter((c): c is ReactElement<SectionProps> => isValidElement(c) && c.type === LegalSection);

  return (
    <main className="plain min-h-dvh bg-bg pb-24">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-2 transition-colors hover:text-text">
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            Stickwell
          </Link>
          <nav aria-label="Legal" className="flex items-center gap-1 text-[0.875rem]">
            {(["privacy", "terms"] as const).map((p) => (
              <Link
                key={p}
                href={`/${p}`}
                aria-current={current === p ? "page" : undefined}
                className={current === p ? "rounded-full bg-[var(--track)] px-3.5 py-1.5 font-medium text-text" : "rounded-full px-3.5 py-1.5 text-text-2 transition-colors hover:text-text"}
              >
                {p === "privacy" ? "Privacy" : "Terms"}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <div className="max-w-2xl pt-14 pb-12 sm:pt-20 sm:pb-16">
          <p className="text-[0.875rem] text-muted">Updated {updated}</p>
          <h1 className="mt-3 text-[2.5rem] sm:text-[3.5rem]">{title}</h1>
          <div className="mt-5 text-[1.0625rem] leading-[1.65] text-text-2">{intro}</div>
        </div>

        <div className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
          <nav aria-label="Contents" className="max-lg:hidden">
            <div className="sticky top-8">
              <p className="text-[0.8125rem] font-medium text-muted">Contents</p>
              <ol className="mt-3 space-y-0.5">
                {sections.map((s, i) => (
                  <li key={s.props.title}>
                    <a href={`#${slug(s.props.title)}`} className="flex gap-3 rounded-lg py-1.5 text-[0.875rem] leading-5 text-text-2 transition-colors hover:text-text">
                      <span className="w-5 shrink-0 tabular-nums text-muted">{i + 1}</span>
                      {s.props.title}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>

          <div>
            {sections.map((s, i) => (
              <section
                key={s.props.title}
                id={slug(s.props.title)}
                aria-labelledby={`${slug(s.props.title)}-h`}
                className="grid scroll-mt-8 gap-x-6 border-t border-border py-8 sm:grid-cols-[2.5rem_minmax(0,1fr)]"
              >
                <span aria-hidden className="pt-0.5 text-[0.9375rem] tabular-nums text-muted">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="max-w-[62ch]">
                  <h2 id={`${slug(s.props.title)}-h`} className="text-[1.125rem]">
                    {s.props.title}
                  </h2>
                  <div className="legal-body mt-3 space-y-3 text-[1rem] leading-[1.7] text-text-2">{s.props.children}</div>
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
