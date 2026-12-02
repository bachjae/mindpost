"use client";
// Sticky desktop study rail (and compact mobile launcher): precision subject-hue icon chips + quick modes.
import Link from "next/link";
import { BookOpen, ChevronRight, CircleHelp, Layers, Mic, MoreHorizontal, PenLine } from "lucide-react";
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export function StudyPanel({ nb, className }: { nb: Notebook; className?: string }) {
  const cards = nb.flashcards?.length ?? 0;
  const quiz = nb.quiz?.length ?? 0;
  const map = nb.maps[0];
  const tiles = [
    {
      label: "Learn",
      aria: "Learn step by step",
      sub: nb.guide ? "Section by section" : "Needs study notes",
      href: `/session?mode=lesson&nb=${nb.id}`,
      icon: BookOpen,
      hue: 5,
      off: !nb.guide,
    },
    {
      label: "Flashcards",
      sub: cards ? `${cards} cards` : "None yet",
      href: `/feed?nb=${nb.id}`,
      icon: Layers,
      hue: 1,
      off: !cards && !nb.maps.some((m) => m.links.length),
      monoSub: !!cards,
    },
    {
      label: "Quiz",
      sub: quiz ? `${quiz} questions` : "None yet",
      href: `/review?nb=${nb.id}`,
      icon: CircleHelp,
      hue: 2,
      off: !quiz && !cards,
      monoSub: !!quiz,
    },
    {
      label: "Explain it back",
      sub: "Teach it, find gaps",
      href: map ? (nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${map.id}` : `/nb/${nb.id}/study#explain`) : `/nb/${nb.id}/study`,
      icon: PenLine,
      hue: 0,
      off: !map,
    },
    {
      label: "Talk",
      sub: "Voice & chat tutor",
      href: `/nb/${nb.id}/ask`,
      icon: Mic,
      hue: 3,
      off: false,
    },
  ];
  const more = [
    { label: "Diagrams", href: `/nb/${nb.id}/diagrams` },
    { label: "Match", href: `/play?nb=${nb.id}` },
    { label: "Practice exam", href: `/session?mode=exam&nb=${nb.id}&n=10` },
    { label: "Written answers", href: `/session?nb=${nb.id}` },
    { label: "All practice", href: `/nb/${nb.id}/study` },
  ];

  return (
    <section aria-label="Study this notebook" className={cn("sheet p-2.5", className)}>
      <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1.5">
        <h2 className="ui text-[0.75rem] font-semibold tracking-[0.06em] text-muted uppercase">Study</h2>
      </div>
      <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        {tiles.map(({ label, aria, sub, href, icon: Icon, hue, off, monoSub }) => (
          <li key={label}>
            <Link
              href={off ? "#" : href}
              aria-label={aria}
              aria-disabled={off || undefined}
              data-hue={hue}
              className={cn(
                "group flex h-full flex-col items-start gap-2.5 rounded-xl p-2.5 transition-all duration-150 lg:flex-row lg:items-center lg:gap-3 lg:px-2.5 lg:py-2",
                off ? "pointer-events-none opacity-45" : "hover:bg-surface-2/80",
              )}
            >
              <span className="emblem-hue flex size-9 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-4" strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="ui block text-[0.875rem] font-semibold leading-tight text-text lg:truncate">
                  {label}
                </span>
                <span className={cn("ui mt-0.5 block text-[0.75rem] text-muted lg:truncate", monoSub && "mono")}>
                  {sub}
                </span>
              </span>
              <ChevronRight
                className="hidden size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text-2 lg:block"
                strokeWidth={1.75}
                aria-hidden
              />
            </Link>
          </li>
        ))}
        <li className="col-span-2 lg:col-span-1">
          <details className="group rounded-xl">
            <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface-2/80 [&::-webkit-details-marker]:hidden">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-2">
                <MoreHorizontal className="size-4" strokeWidth={2} aria-hidden />
              </span>
              <span className="ui flex-1 text-[0.875rem] font-semibold text-text">More</span>
              <ChevronRight
                className="size-4 shrink-0 text-muted transition-transform duration-150 group-open:rotate-90"
                strokeWidth={1.75}
                aria-hidden
              />
            </summary>
            <ul className="ui mb-1 ml-12 mt-1 space-y-0.5 border-l border-border pl-2.5 text-[0.8125rem] font-medium">
              {more.map((m) => (
                <li key={m.label}>
                  <Link
                    href={m.href}
                    className="block rounded-lg px-2.5 py-1.5 text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
                  >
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
