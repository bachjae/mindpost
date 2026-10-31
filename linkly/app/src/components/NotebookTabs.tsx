"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenText, Map as MapIcon, MessageCircleQuestion } from "lucide-react";
import { cn } from "@/lib/util";

/** Everything about one notebook lives under these tabs. */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const tabs = [
    { href: `/nb/${nbId}`, label: "Maps", icon: MapIcon, active: pathname === `/nb/${nbId}` || pathname.includes("/map/") || pathname.includes("/learn/") },
    { href: `/nb/${nbId}/ask`, label: "Ask Lin", icon: MessageCircleQuestion, active: pathname.endsWith("/ask") },
    { href: `/nb/${nbId}/summary`, label: "Summary", icon: BookOpenText, active: pathname.endsWith("/summary") },
  ];
  return (
    <nav aria-label="Notebook" className={cn("flex gap-1 overflow-x-auto border-b-2 border-border [scrollbar-width:none]", className)}>
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "-mb-0.5 flex h-11 items-center justify-center gap-1.5 whitespace-nowrap border-b-4 px-3 text-sm font-extrabold uppercase tracking-wide transition-colors",
            active ? "border-primary text-text" : "border-transparent text-text-2 hover:text-text",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
