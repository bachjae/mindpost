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
      <ul className="mt-1.5 space-y-1.5 text-text-2">
        {items.map((x) => (
          <li key={x} className="leading-relaxed">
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
  return (
    <article aria-label={title} data-hue={2} data-recap={last ? "last" : undefined} className="lens page quiet scroll-mt-20 rounded-[1.75rem] px-6 py-6 text-[0.9375rem] sm:px-8 sm:py-7">
      <header className="flex items-center gap-4">
        <Art3D name="books" className="-ml-1 size-14 shrink-0" />
        <div>
          <h2 className="serif text-[1.625rem]">{title}</h2>
          <p className="text-[0.875rem] text-text-2">{new Date(recap.at).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</p>
        </div>
      </header>
      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <List title="You showed you know" items={recap.learned} />
        <List title="Still shaky" items={recap.shaky} />
        <List title="Worth asking a teacher" items={recap.ask} />
      </div>
      {recap.cards.length > 0 && (
        <section className="mt-6">
          <h3 className="font-semibold">{recap.cards.length === 1 ? "A card from this" : `${recap.cards.length} cards from this`}</h3>
          <ul className="mt-1 divide-y divide-border">
            {recap.cards.map((c) => (
              <li key={c.front} className="py-3">
                <p>
                  <Front text={c.front} />
                </p>
                <p className="mt-0.5 text-text-2">{c.back}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {recap.cards.length > 0 &&
          onKeep &&
          (recap.kept ? (
            <p className="inline-flex h-11 items-center gap-2 text-text-2" role="status">
              <Check className="size-4" aria-hidden /> In your flashcards
            </p>
          ) : (
            <button type="button" onClick={onKeep} className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-medium text-on-primary transition-colors hover:bg-primary-hover">
              {recap.cards.length === 1 ? "Keep this card" : `Keep these ${recap.cards.length} cards`}
            </button>
          ))}
        {recap.next && onNext && (
          <button type="button" onClick={onNext} className="inline-flex min-h-11 items-center rounded-full bg-[var(--track)] px-5 py-2 text-left font-medium transition-colors hover:bg-surface-3">
            Next: {recap.next}
          </button>
        )}
      </div>
    </article>
  );
}
