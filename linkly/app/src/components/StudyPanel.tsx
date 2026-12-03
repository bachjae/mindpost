"use client";
// The ways to study a notebook, beside its notes: an object, a word, and nothing else.
import Link from "next/link";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export function StudyPanel({ nb, className }: { nb: Notebook; className?: string }) {
  const cards = nb.flashcards?.length ?? 0;
  const quiz = nb.quiz?.length ?? 0;
  const map = nb.maps[0];
  const ways: { label: string; aria?: string; href: string; icon: Icon3DName; n?: number; off: boolean }[] = [
    { label: "Learn", aria: "Learn step by step", href: `/session?mode=lesson&nb=${nb.id}`, icon: "books", off: !nb.guide },
    { label: "Flashcards", href: `/feed?nb=${nb.id}`, icon: "cards", n: cards, off: !cards && !nb.maps.some((m) => m.links.length) },
    { label: "Quiz", href: `/review?nb=${nb.id}`, icon: "bulb", n: quiz, off: !quiz && !cards },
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
      <ul className="grid grid-cols-4 gap-1 lg:grid-cols-1">
        {ways.map(({ label, aria, href, icon, n, off }) => (
          <li key={label}>
            <Link
              href={off ? "#" : href}
              aria-label={aria}
              aria-disabled={off || undefined}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-[0.8125rem] font-medium transition-colors lg:flex-row lg:gap-3.5 lg:px-3 lg:py-2 lg:text-[0.9375rem]",
                off ? "pointer-events-none opacity-40" : "hover:bg-[var(--track)]",
              )}
            >
              <Icon3D name={icon} className="size-10 lg:size-9" />
              {label}
              {!!n && <span className="ml-auto hidden text-[0.8125rem] tabular-nums text-muted lg:block">{n}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
