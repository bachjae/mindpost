"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap, Mic, NotebookText, Shapes } from "lucide-react";
import { cn } from "@/lib/util";

/** Everything about one notebook lives under these four tabs: a segmented control that stays in reach. */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const base = `/nb/${nbId}`;
  const tabs = [
    { href: base, label: "Diagrams", icon: Shapes, active: pathname === base || pathname.includes("/map/") || pathname.includes("/learn/") },
    { href: `${base}/study`, label: "Study", icon: GraduationCap, active: pathname.endsWith("/study") },
    { href: `${base}/ask`, label: "Talk", icon: Mic, active: pathname.endsWith("/ask") },
    { href: `${base}/notes`, label: "Notes", icon: NotebookText, active: pathname.endsWith("/notes") },
  ];
  return (
    <nav aria-label="Notebook" className={cn("ui grid grid-cols-4 gap-1 rounded-2xl border-[1.5px] border-ink bg-surface p-1 shadow-[var(--print)]", className)}>
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn("flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.6875rem] font-semibold transition-colors sm:flex-row sm:gap-2 sm:text-[0.875rem]", active ? "bg-ink font-bold text-on-primary shadow-[inset_0_-3px_0_0_var(--spot)]" : "text-text-2 hover:bg-surface-2 hover:text-text")}
        >
          <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
