"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { BarChart3, FilePlus2, Home, Mic, Palette, Settings, Zap } from "@/components/Icon3D";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/pop";
import { cn, hueOf } from "@/lib/util";
import { ArtImage, artFor } from "./NotebookArt";

type ThemeChoice = "dark" | "light" | "system";

interface PaletteItem {
  id: string;
  group: "Go to" | "Notebooks" | "Appearance";
  title: string;
  subtitle?: string;
  keywords: string;
  icon: ReactNode;
  badge?: string;
  activeState?: boolean;
  onSelect: () => void;
}

function scoreMatch(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const t = target.toLowerCase();
  if (t === q) return 120;
  if (t.startsWith(q)) return 100;
  const wordIdx = t.indexOf(` ${q}`);
  if (wordIdx !== -1) return 85;
  const subIdx = t.indexOf(q);
  if (subIdx !== -1) return 70 - Math.min(20, subIdx);

  // Ordered subsequence fuzzy match
  let qi = 0;
  let gaps = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
    else if (qi > 0) gaps++;
  }
  return qi === q.length ? Math.max(10, 45 - gaps) : 0;
}

function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem("linkly-theme", theme);
  } catch {
    /* ignore private storage errors */
  }
}

export function CommandPalette({
  open,
  onOpenChange,
  isFocusMode = false,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  isFocusMode?: boolean;
}) {
  const router = useRouter();
  const { ready, notebooks, profile } = useLinkly();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentTheme, setCurrentTheme] = useState<ThemeChoice>("system");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const due = ready ? practiceCounts(notebooks, profile).waiting : 0;

  // Global ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (isFocusMode) {
          const el = e.target as HTMLElement | null;
          if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) {
            return;
          }
        }
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange, isFocusMode]);

  // Reset state & focus input when opened
  useEffect(() => {
    if (!open) return;
    const t = document.documentElement.dataset.theme;
    /* eslint-disable react-hooks/set-state-in-effect -- sync modal state on open */
    setCurrentTheme(t === "dark" || t === "light" || t === "system" ? t : "system");
    setQuery("");
    setSelectedIndex(0);
    /* eslint-enable react-hooks/set-state-in-effect */
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (href: string) => () => {
      onOpenChange(false);
      router.push(href);
    };
    const pickTheme = (t: ThemeChoice) => () => {
      applyTheme(t);
      setCurrentTheme(t);
      onOpenChange(false);
    };

    const quickActions: PaletteItem[] = [
      {
        id: "act-review",
        group: "Go to",
        title: "Review",
        subtitle: "Practise what is due today",
        keywords: "review practice quiz flashcards due study today srs",
        badge: due > 0 ? `${due} to practise` : "All done",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[color-mix(in_srgb,var(--accent)_32%,var(--border))] bg-accent-soft text-accent">
            <Zap className="size-3.5" strokeWidth={2} aria-hidden />
          </span>
        ),
        onSelect: go("/review"),
      },
      {
        id: "act-new",
        group: "Go to",
        title: "New notes",
        subtitle: "Paste notes, add a PDF or record a lecture",
        keywords: "new create add notes upload pdf audio lecture study guide",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <FilePlus2 className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/new"),
      },
      {
        id: "act-talk",
        group: "Go to",
        title: "Talk",
        subtitle: "Ask Memo about your notes, or explain them out loud",
        keywords: "talk ask voice chat tutor socratic microphone",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Mic className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/talk"),
      },
      {
        id: "act-progress",
        group: "Go to",
        title: "Your progress",
        subtitle: "Level, streak and badges",
        keywords: "progress analytics stats xp level streak badges mastery",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <BarChart3 className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/study"),
      },
      {
        id: "act-home",
        group: "Go to",
        title: "Home",
        subtitle: "All your notebooks",
        keywords: "home dashboard library shelf overview",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Home className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/home"),
      },
      {
        id: "act-settings",
        group: "Go to",
        title: "Settings",
        subtitle: "AI, voice and your data",
        keywords: "settings preferences gemini api key local ai voice account export",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Settings className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/settings"),
      },
    ];

    const notebookItems: PaletteItem[] = notebooks.map((nb) => {
      return {
        id: `nb-${nb.id}`,
        group: "Notebooks",
        title: nb.title,
        // "General" is what no-AI notes are filed under: it says nothing, so the size of the notebook stands in.
        subtitle: nb.subject && nb.subject !== "General" ? nb.subject : `${nb.flashcards?.length ?? 0} ${nb.flashcards?.length === 1 ? "card" : "cards"}`,
        keywords: `notebook ${nb.title} ${nb.subject ?? ""} ${nb.maps.map((m) => m.title).join(" ")}`,
        icon: (
          <span data-hue={hueOf(nb.id)} className="emblem-hue flex size-7 shrink-0 items-center justify-center rounded-lg">
            <ArtImage art={artFor(nb)} className="size-4" />
          </span>
        ),
        onSelect: go(`/nb/${nb.id}`),
      };
    });

    const appearanceItems: PaletteItem[] = [
      {
        id: "theme-dark",
        group: "Appearance",
        title: "Dark mode",
        keywords: "theme dark mode night obsidian appearance",
        activeState: currentTheme === "dark",
        badge: currentTheme === "dark" ? "On" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Palette className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("dark"),
      },
      {
        id: "theme-light",
        group: "Appearance",
        title: "Light mode",
        keywords: "theme light mode day pearl appearance",
        activeState: currentTheme === "light",
        badge: currentTheme === "light" ? "On" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Palette className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("light"),
      },
      {
        id: "theme-system",
        group: "Appearance",
        title: "Match my device",
        keywords: "theme system auto device os appearance",
        activeState: currentTheme === "system",
        badge: currentTheme === "system" ? "On" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Palette className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("system"),
      },
    ];

    return [...quickActions, ...notebookItems, ...appearanceItems];
  }, [notebooks, due, currentTheme, onOpenChange, router]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return items;
    return items
      .map((item) => ({
        item,
        score: Math.max(
          scoreMatch(q, item.title) * 1.2,
          scoreMatch(q, `${item.title} ${item.subtitle ?? ""} ${item.keywords}`),
        ),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }, [items, query]);

  const activeIdx = filtered.length === 0 ? -1 : Math.min(selectedIndex, filtered.length - 1);

  useEffect(() => {
    if (!open || activeIdx < 0) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-cmd-idx="${activeIdx}"]`);
    row?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  if (!open) return null;

  const groups: PaletteItem["group"][] = ["Go to", "Notebooks", "Appearance"];
  let runningIdx = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[10vh] backdrop-blur-md sm:pt-[14vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        data-testid="command-palette"
        className="animate-pop-in relative w-full max-w-[36rem] overflow-hidden rounded-2xl border border-border-strong bg-surface/95 shadow-[0_28px_80px_-16px_rgba(0,0,0,0.58),inset_0_1px_0_var(--border-glow)] backdrop-blur-2xl"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (filtered.length > 0) setSelectedIndex((activeIdx + 1) % filtered.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (filtered.length > 0) setSelectedIndex((activeIdx - 1 + filtered.length) % filtered.length);
          } else if (e.key === "Enter" && activeIdx >= 0) {
            e.preventDefault();
            filtered[activeIdx]?.onSelect();
          }
        }}
      >
        {/* Top Search Input Bar */}
        <div className="flex h-13 items-center gap-3 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-accent" strokeWidth={2} aria-hidden />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search notebooks and actions"
            aria-label="Search commands and notebooks"
            autoComplete="off"
            spellCheck={false}
            className="ui h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] text-text placeholder:text-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="-mr-2 flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text"
            aria-label="Close command palette"
            >
              <X className="size-4" aria-hidden />
            </button>
        </div>

        {/* Results */}
        <div ref={listRef} role="listbox" aria-label="Commands" className="max-h-[min(24rem,56vh)] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
              <p className="ui text-[0.875rem] font-medium text-text">Nothing matches</p>
              <p className="ui text-[0.8125rem] text-muted">Try “review”, “new” or “dark”.</p>
            </div>
          ) : (
            groups.map((group) => {
              const groupItems = filtered.filter((i) => i.group === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} className="mb-2 last:mb-0">
                  <div className="px-2.5 pb-1 pt-1.5 text-[0.8125rem] font-medium text-muted">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const idx = runningIdx++;
                      const active = idx === activeIdx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-cmd-idx={idx}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={item.onSelect}
                          className={cn(
                            "ui group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                            active
                              ? "bg-surface-2 text-text"
                              : "text-text hover:bg-surface-2/70",
                          )}
                        >
                          {item.icon}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.875rem] font-medium leading-snug">{item.title}</span>
                            {item.subtitle && (
                              <span className="block truncate text-[0.8125rem] text-text-2">{item.subtitle}</span>
                            )}
                          </span>
                          {item.badge && (
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium tabular-nums",
                                item.activeState
                                  ? "bg-primary text-on-primary"
                                  : "bg-surface-2 text-text-2",
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
