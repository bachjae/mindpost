"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, MessageCircle, Network, Zap, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/util";

/**
 * The notebook's four pages as one segmented control (the shadcn/ui Tabs pattern):
 * a quiet track, and the page you are on lifted onto a white chip.
 */
export function NotebookTabs({ nbId, className }: { nbId: string; className?: string }) {
  const pathname = usePathname();
  const base = `/nb/${nbId}`;
  const tabs: {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
  }[] = [
    {
      href: base,
      label: "Notes",
      icon: BookOpen,
      active: pathname === base || pathname.endsWith("/notes"),
    },
    {
      href: `${base}/study`,
      label: "Practice",
      icon: Zap,
      active: pathname.endsWith("/study"),
    },
    {
      href: `${base}/diagrams`,
      label: "Diagrams",
      icon: Network,
      active: pathname.endsWith("/diagrams") || pathname.includes("/map/") || pathname.includes("/learn/"),
    },
    {
      href: `${base}/ask`,
      label: "Talk",
      icon: MessageCircle,
      active: pathname.endsWith("/ask"),
    },
  ];
  return (
    <nav aria-label="Notebook" className={cn("flex", className)}>
      <ul className="flex w-full gap-1 rounded-full bg-[var(--track)] p-1 sm:w-auto">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <li key={href} className="flex-1 sm:flex-none">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center justify-center gap-2 rounded-full px-3 text-[0.875rem] transition-colors sm:px-4",
                active ? "bg-surface font-medium text-text shadow-[0_1px_2px_rgba(29,26,22,0.08),0_0_0_1px_rgba(29,26,22,0.04)]" : "text-text-2 hover:text-text",
              )}
            >
              <Icon className="size-4 shrink-0 max-[380px]:hidden" strokeWidth={active ? 2 : 1.75} aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
