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
    <nav aria-label="Notebook" className={cn("flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-surface-2 p-1 [scrollbar-width:none]", className)}>
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[0.9375rem] font-extrabold transition-colors",
            active ? "bg-surface text-text shadow-[0_2px_0_var(--border)]" : "text-text-2 hover:text-text",
          )}
        >
          <Icon className="size-4" strokeWidth={2.5} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
