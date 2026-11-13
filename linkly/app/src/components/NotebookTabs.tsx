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
    <nav aria-label="Notebook" className={cn("ui -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0", className)}>
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn("flex h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium transition-colors", active ? "bg-ink text-on-primary" : "bg-surface text-text-2 hover:text-text")}
        >
          <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
