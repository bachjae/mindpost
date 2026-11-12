"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/util";

/** Everything about one notebook lives under these four tabs. */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const base = `/nb/${nbId}`;
  const tabs = [
    { href: base, label: "Diagrams", active: pathname === base || pathname.includes("/map/") || pathname.includes("/learn/") },
    { href: `${base}/study`, label: "Study", active: pathname.endsWith("/study") },
    { href: `${base}/ask`, label: "Talk", active: pathname.endsWith("/ask") },
    { href: `${base}/notes`, label: "Notes", active: pathname.endsWith("/notes") },
  ];
  return (
    <nav aria-label="Notebook" className={cn("ui flex gap-6 overflow-x-auto border-b border-border text-[0.875rem] [scrollbar-width:none]", className)}>
      {tabs.map(({ href, label, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn("-mb-px whitespace-nowrap border-b-[2px] pb-2.5 pt-1 transition-colors", active ? "border-ink font-medium text-text" : "border-transparent text-text-2 hover:text-text")}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
