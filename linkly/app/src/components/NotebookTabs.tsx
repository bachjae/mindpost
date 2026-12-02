"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Layers, MessageSquare, Shapes } from "lucide-react";
import { cn } from "@/lib/util";

/** Segmented precision tab rail for switching between Notes, Practice, Diagrams, and Talk. */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const base = `/nb/${nbId}`;
  const tabs = [
    { href: base, label: "Notes", icon: BookOpenText, active: pathname === base || pathname.endsWith("/notes") },
    { href: `${base}/study`, label: "Practice", icon: Layers, active: pathname.endsWith("/study") },
    {
      href: `${base}/diagrams`,
      label: "Diagrams",
      icon: Shapes,
      active: pathname.endsWith("/diagrams") || pathname.includes("/map/") || pathname.includes("/learn/"),
    },
    { href: `${base}/ask`, label: "Talk", icon: MessageSquare, active: pathname.endsWith("/ask") },
  ];
  return (
    <nav
      aria-label="Notebook"
      className={cn(
        "ui glass inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl p-1 [scrollbar-width:none]",
        className,
      )}
    >
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 sm:px-3.5 text-[0.8125rem] font-medium transition-all duration-150",
            active
              ? "bg-surface-2 text-text shadow-[inset_0_1px_0_var(--border-glow,rgba(255,255,255,0.08)),0_1px_2px_rgba(0,0,0,0.08)] ring-1 ring-border-strong/60 font-semibold"
              : "text-text-2 hover:bg-surface-2/50 hover:text-text",
          )}
        >
          <Icon
            className={cn("hidden size-3.5 shrink-0 transition-colors sm:block", active ? "text-[var(--accent-text,currentColor)]" : "text-muted")}
            strokeWidth={2}
            aria-hidden
          />
          {label}
        </Link>
      ))}
    </nav>
  );
}
