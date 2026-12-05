"use client";
// The ways to study a notebook, beside its notes: an object, a word, and nothing else.
import Link from "next/link";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { practiceCounts } from "@/lib/srs";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

type Way = { label: string; aria?: string; href: string; icon: Icon3DName; n?: number; off?: boolean; only?: "phone" | "wide"; main?: boolean };

/** One slim row on phones and tablets, a short list beside the notes on wide screens. */
export function StudyPanel({ nb, className }: { nb: Notebook; className?: string }) {
  const { profile } = useLinkly();
  const waiting = practiceCounts([nb], profile).waiting;
  const cards = nb.flashcards?.length ?? 0;
  const quiz = nb.quiz?.length ?? 0;
  const map = nb.maps[0];
  const ways: Way[] = [
    // On phones the header has no room for it, and it goes where Quiz goes: it takes Quiz's place.
    { label: "Practice", aria: `Practice, ${waiting} due today`, href: `/review?nb=${nb.id}`, icon: "bolt", off: !waiting, only: "phone", main: true },
    { label: "Learn", aria: "Learn step by step", href: `/session?mode=lesson&nb=${nb.id}`, icon: "books", off: !nb.guide },
    { label: "Flashcards", href: `/feed?nb=${nb.id}`, icon: "cards", n: cards, off: !cards && !nb.maps.some((m) => m.links.length) },
    { label: "Quiz", href: `/review?nb=${nb.id}`, icon: "bulb", n: quiz, off: !quiz && !cards, only: waiting ? "wide" : undefined },
    {
      label: "Explain",
      aria: "Explain it back",
      href: map ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${map.id}` : `/nb/${nb.id}/study#explain`) : "#",
      icon: "bubble",
      off: !map,
    },
  ];
  return (
    <section aria-label="Study this notebook" className={className}>
      <ul className="lens quiet flex gap-0.5 rounded-[1.375rem] p-1 lg:flex-col lg:rounded-[1.5rem] lg:p-2">
        {ways
          .filter((w) => !(w.main && !waiting))
          .map(({ label, aria, href, icon, n, off, only, main }) => (
            <li key={icon} className={cn("flex-auto", only === "phone" && "sm:hidden", only === "wide" && "max-sm:hidden")}>
              <Link
                href={off ? "#" : href}
                aria-label={aria}
                aria-disabled={off || undefined}
                tabIndex={off ? -1 : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 whitespace-nowrap rounded-[1.125rem] px-1.5 py-1.5 text-[0.8125rem] font-medium leading-4 transition-colors sm:flex-row sm:justify-center sm:gap-2.5 sm:px-3 sm:text-[0.9375rem] lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-2.5",
                  main ? "bg-primary text-on-primary" : off ? "pointer-events-none text-muted" : "hover:bg-[var(--track)]",
                )}
              >
                <Icon3D name={icon} className={cn("size-7 sm:size-8", off && "opacity-40 grayscale")} />
                {label}
                {!!n && <span className="ml-auto hidden pr-1 text-[0.8125rem] tabular-nums text-muted lg:block">{n}</span>}
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}
