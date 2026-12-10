"use client";
import { useEffect, useId, useRef, useState } from "react";
import { DotsThree } from "@phosphor-icons/react";
import { cn } from "@/lib/util";

export type MoreItem = { label: string; onSelect: () => void; danger?: boolean; icon?: React.ReactNode };

/**
 * A quiet "more" button that opens a small menu (WAI-ARIA menu button pattern, as in Radix DropdownMenu):
 * arrow keys move between items, Escape or a click outside closes it and focus goes back to the button.
 */
export function MoreMenu({ label, items, className }: { label: string; items: MoreItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  const focusItem = (i: number) => {
    const els = list.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]");
    if (!els?.length) return;
    els[(i + els.length) % els.length].focus();
  };

  useEffect(() => {
    if (!open) return;
    focusItem(0);
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const els = [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const at = els.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(at + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusItem(at - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusItem(-1);
    }
  };

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn("flex size-10 items-center justify-center rounded-full text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text", open && "bg-[var(--track)] text-text")}
      >
        <DotsThree weight="bold" className="size-5" aria-hidden />
      </button>
      {open && (
        <ul
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={onKey}
          className="animate-menu absolute right-0 top-full z-40 mt-1.5 min-w-44 origin-top-right rounded-2xl border border-border bg-surface p-1.5 shadow-[0_6px_16px_-8px_rgb(40_34_24/0.14)]"
        >
          {items.map((it) => (
            <li key={it.label} role="none">
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className={cn(
                  "flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[0.9375rem] outline-none transition-colors hover:bg-[var(--bg)] focus-visible:bg-[var(--bg)]",
                  it.danger ? "text-bad" : "text-text",
                )}
              >
                {it.icon}
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
