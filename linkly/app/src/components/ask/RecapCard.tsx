"use client";
// The card that ends a talk: what stuck, what didn't, cards to keep, and where to start next time.
import { Check } from "lucide-react";
import { Art3D } from "@/components/Art3D";
import type { Recap } from "@/lib/types";

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 space-y-1 text-text-2">
        {items.map((x) => (
          <li key={x} className="leading-snug">
            {x}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A sentence with its blank drawn as a line. */
function Front({ text }: { text: string }) {
  const parts = text.split(/_{2,}/);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && <span className="mx-1 inline-block w-14 border-b-2 border-border-strong align-baseline" aria-label="blank" />}
          {p}
        </span>
      ))}
    </>
  );
}

export function RecapCard({ recap, onKeep, onNext, last, title = "What to keep" }: { recap: Recap; last?: boolean; onKeep?: () => void; onNext?: () => void; title?: string }) {
  const lists = [
    { title: "You showed you know", items: recap.learned },
    { title: "Still shaky", items: recap.shaky },
    { title: "Worth asking a teacher", items: recap.ask },
  ].filter((l) => l.items.length);
  return (
    <article aria-label={title} data-hue={2} data-recap={last ? "last" : undefined} className="lens page quiet scroll-mt-20 rounded-[1.75rem] px-5 py-5 text-[0.9375rem] sm:px-7 sm:py-6 lg:scroll-mt-8">
      <header className="flex items-center gap-3">
        <Art3D name="books" className="-ml-1 size-12 shrink-0" />
        <h2 className="serif flex-1 text-[1.5rem]">{title}</h2>
        <p className="text-[0.875rem] text-text-2">{new Date(recap.at).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</p>
      </header>
      {lists.length > 0 && (
        // The first list on the left, the others on the right of it.
        <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <List {...lists[0]} />
          {lists.length > 1 && (
            <div className="space-y-4">
              {lists.slice(1).map((l) => (
                <List key={l.title} {...l} />
              ))}
            </div>
          )}
        </div>
      )}
      {recap.cards.length > 0 && (
        <section className="mt-5">
          <h3 className="font-semibold">{recap.cards.length === 1 ? "A card from this" : `${recap.cards.length} cards from this`}</h3>
          <ul className="mt-1 divide-y divide-border">
            {recap.cards.map((c) => (
              <li key={c.front} className="grid gap-x-8 py-2 leading-snug sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <p>
                  <Front text={c.front} />
                </p>
                <p className="text-text-2">{c.back}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {recap.cards.length > 0 &&
          onKeep &&
          (recap.kept ? (
            <p className="inline-flex h-11 items-center gap-2 pr-3 text-text-2" role="status">
              <Check className="size-4" aria-hidden /> In your flashcards
            </p>
          ) : (
            <button type="button" onClick={onKeep} className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-medium text-on-primary transition-colors hover:bg-primary-hover">
              {recap.cards.length === 1 ? "Keep this card" : `Keep these ${recap.cards.length} cards`}
            </button>
          ))}
        {recap.next && onNext && (
          <button type="button" onClick={onNext} className="inline-flex min-h-11 items-center rounded-full bg-[var(--track)] px-5 py-2 text-left font-medium leading-snug transition-colors hover:bg-surface-3">
            Next: {recap.next}
          </button>
        )}
      </div>
    </article>
  );
}
