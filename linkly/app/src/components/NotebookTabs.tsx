"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/util";

/** The notebook's four pages, as plain words on a line. */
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
    <nav aria-label="Notebook" className={cn("flex gap-6 border-b border-border sm:gap-8", className)}>
      {tabs.map(({ href, label, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "-mb-px flex h-11 shrink-0 items-center border-b-2 text-[0.9375rem] transition-colors",
            active ? "border-text font-semibold text-text" : "border-transparent text-text-2 hover:text-text",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
