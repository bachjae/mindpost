"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/util";

/** The notebook's pages as a row of pills: the open one is a white pill on the lavender page. */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const base = `/nb/${nbId}`;
  const tabs = [
    { href: base, label: "Notes", active: pathname === base || pathname.endsWith("/notes") },
    { href: `${base}/study`, label: "Practice", active: pathname.endsWith("/study") },
    { href: `${base}/diagrams`, label: "Diagrams", active: pathname.endsWith("/diagrams") || pathname.includes("/map/") || pathname.includes("/learn/") },
    { href: `${base}/ask`, label: "Talk", active: pathname.endsWith("/ask") },
  ];
  return (
    <nav aria-label="Notebook" className={cn("ui flex gap-1 overflow-x-auto [scrollbar-width:none]", className)}>
      {tabs.map(({ href, label, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn("flex h-10 shrink-0 items-center rounded-pill px-4 text-[0.875rem] font-semibold transition-colors", active ? "bg-surface text-text shadow-[var(--shadow)]" : "text-text-2 hover:bg-surface/60 hover:text-text")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
