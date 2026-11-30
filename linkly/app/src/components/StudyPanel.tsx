"use client";
// The ways to study one notebook, as pastel tiles: beside the notes on wide screens, above them on phones.
// The core five are always here; the rest (diagrams, match, a timed exam, written answers) sit under More.
import Link from "next/link";
import { BookOpen, ChevronRight, CircleHelp, Layers, Mic, MoreHorizontal, PenLine } from "lucide-react";
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export function StudyPanel({ nb, className }: { nb: Notebook; className?: string }) {
  const cards = nb.flashcards?.length ?? 0;
  const quiz = nb.quiz?.length ?? 0;
  const map = nb.maps[0];
  const tiles = [
    { label: "Learn", aria: "Learn step by step", sub: nb.guide ? "A section at a time" : "Needs study notes", href: `/session?mode=lesson&nb=${nb.id}`, icon: BookOpen, hue: 5, off: !nb.guide },
    { label: "Flashcards", sub: cards ? `${cards} cards` : "None yet", href: `/feed?nb=${nb.id}`, icon: Layers, hue: 1, off: !cards && !nb.maps.some((m) => m.links.length) },
    { label: "Quiz", sub: quiz ? `${quiz} questions` : "None yet", href: `/review?nb=${nb.id}`, icon: CircleHelp, hue: 2, off: !quiz && !cards },
    { label: "Explain it back", sub: "Teach it, find gaps", href: map ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${map.id}` : `/nb/${nb.id}/study#explain`) : `/nb/${nb.id}/study`, icon: PenLine, hue: 0, off: !map },
    { label: "Talk", sub: "Ask out loud", href: `/nb/${nb.id}/ask`, icon: Mic, hue: 3, off: false },
  ];
  const more = [
    { label: "Diagrams", href: `/nb/${nb.id}/diagrams` },
    { label: "Match", href: `/play?nb=${nb.id}` },
    { label: "Practice exam", href: `/session?mode=exam&nb=${nb.id}&n=10` },
    { label: "Written answers", href: `/session?nb=${nb.id}` },
    { label: "All practice", href: `/nb/${nb.id}/study` },
  ];
  return (
    <section aria-label="Study this notebook" className={cn("sheet p-2", className)}>
      <h2 className="ui px-3 pb-1 pt-3 text-[0.8125rem] font-bold text-muted">Study</h2>
      <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        {tiles.map(({ label, aria, sub, href, icon: Icon, hue, off }) => (
          <li key={label}>
            <Link
              href={off ? "#" : href}
              aria-label={aria}
              aria-disabled={off || undefined}
              data-hue={hue}
              className={cn("flex h-full flex-col items-start gap-2.5 rounded-2xl p-3 transition-colors lg:flex-row lg:items-center lg:gap-3 lg:p-2.5", off ? "pointer-events-none opacity-45" : "hover:bg-surface-2")}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink" style={{ background: "var(--hue)" }}>
                <Icon className="size-5" strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="ui block text-[0.9375rem] font-bold leading-tight lg:truncate">{label}</span>
                <span className="ui mt-0.5 block text-[0.75rem] font-medium text-muted lg:truncate">{sub}</span>
              </span>
              <ChevronRight className="hidden size-4 shrink-0 text-muted lg:block" strokeWidth={2.25} aria-hidden />
            </Link>
          </li>
        ))}
        <li className="col-span-2 lg:col-span-1">
          <details className="group rounded-2xl">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-2.5 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-2">
                <MoreHorizontal className="size-5" strokeWidth={2} aria-hidden />
              </span>
              <span className="ui flex-1 text-[0.9375rem] font-bold">More</span>
              <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" strokeWidth={2.25} aria-hidden />
            </summary>
            <ul className="ui mb-1 ml-14 mt-0.5 space-y-0.5 text-[0.875rem] font-medium">
              {more.map((m) => (
                <li key={m.label}>
                  <Link href={m.href} className="block rounded-xl px-3 py-2 text-text-2 hover:bg-surface-2 hover:text-text">
                    {m.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </li>
      </ul>
    </section>
  );
}
