"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/util";

/**
 * The notebook's four pages as line tabs (shadcn/ui Tabs, `variant="line"`): plain words on one hairline,
 * and a 2px rule under the page you are on. No icons, no track.
 */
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
    <nav aria-label="Notebook" className={cn("border-b border-border", className)}>
      <ul className="-mb-px flex gap-6 sm:gap-8">
        {tabs.map(({ href, label, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 items-center text-[0.9375rem] transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-opacity",
                active ? "font-medium text-text after:bg-text after:opacity-100" : "text-text-2 after:opacity-0 hover:text-text",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
