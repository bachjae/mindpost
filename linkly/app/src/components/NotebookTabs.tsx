"use client";
import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/util";

/** Where the rule sat on the last notebook page, so the next page can slide it over from there. */
let last: { left: number; width: number } | null = null;

/**
 * The notebook's four pages as line tabs (shadcn/ui Tabs, `variant="line"`): plain words on one hairline,
 * and a 2px rule under the page you are on. The rule slides from the tab you left to the one you opened,
 * the way Vercel's dashboard tabs do. No icons, no track.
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
  const at = tabs.findIndex((t) => t.active);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const nav = useRef<HTMLElement>(null);
  const rule = useRef<HTMLSpanElement>(null);

  // Drawn straight on the DOM: nothing here needs a render.
  useLayoutEffect(() => {
    const bar = rule.current;
    const draw = (to: { left: number; width: number }, slide: boolean) => {
      if (!bar) return;
      bar.style.transitionDuration = slide ? "" : "0ms";
      bar.style.width = `${to.width}px`;
      bar.style.transform = `translateX(${to.left}px)`;
    };
    const place = (slide: boolean) => {
      const el = links.current[at];
      if (!el || !bar) return;
      last = { left: el.offsetLeft, width: el.offsetWidth };
      draw(last, slide);
      bar.style.opacity = "1";
      nav.current?.setAttribute("data-ready", "");
    };
    const onResize = () => place(false);
    window.addEventListener("resize", onResize);
    let frame = 0;
    if (last && at >= 0) {
      // Start where the last page left it, then glide over on the next frame.
      draw(last, false);
      if (bar) bar.style.opacity = "1";
      nav.current?.setAttribute("data-ready", "");
      frame = requestAnimationFrame(() => place(true));
    } else place(false);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [at]);

  return (
    <nav ref={nav} aria-label="Notebook" className={cn("group/tabs relative border-b border-border", className)}>
      <ul className="-mb-px flex gap-6 sm:gap-8">
        {tabs.map(({ href, label, active }, i) => (
          <li key={href}>
            <Link
              ref={(el) => {
                links.current[i] = el;
              }}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 items-center text-[0.9375rem] transition-colors",
                active ? "font-medium text-text" : "text-text-2 hover:text-text",
                // Before the first measure (and with scripts off) the tab draws its own rule.
                active && "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-text group-data-[ready]/tabs:after:hidden",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <span
        ref={rule}
        aria-hidden
        className="pointer-events-none absolute -bottom-px left-0 h-0.5 w-0 rounded-full bg-text opacity-0 transition-[transform,width] duration-300 ease-[cubic-bezier(.16,1,.3,1)]"
      />
    </nav>
  );
}
