"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CornerDownLeft,
  FilePlus2,
  Home,
  Mic,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { practiceCounts } from "@/lib/srs";
import { cn, currentStreak, hueOf } from "@/lib/util";
import { levelInfo } from "@/lib/xp";
import { ArtImage, artFor } from "./NotebookArt";

type ThemeChoice = "dark" | "light" | "system";

interface PaletteItem {
  id: string;
  group: "Quick Actions" | "Notebooks" | "Appearance";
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
  const streak = ready ? currentStreak(profile) : 0;
  const lv = levelInfo(profile.xp);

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
        group: "Quick Actions",
        title: "Start Today's Review",
        subtitle: "Spaced repetition & recall queue",
        keywords: "review practice quiz flashcards due study today srs",
        badge: due > 0 ? `${due} ready` : "Caught up",
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[color-mix(in_srgb,var(--accent)_32%,var(--border))] bg-accent-soft text-accent">
            <Zap className="size-3.5" strokeWidth={2} aria-hidden />
          </span>
        ),
        onSelect: go("/review"),
      },
      {
        id: "act-new",
        group: "Quick Actions",
        title: "New Study Notes",
        subtitle: "Paste notes, upload PDF, or transcribe audio",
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
        group: "Quick Actions",
        title: "Talk to Notes",
        subtitle: "Socratic voice & chat tutor",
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
        group: "Quick Actions",
        title: "View Progress",
        subtitle: "Mastery analytics, XP & streak telemetry",
        keywords: "progress analytics stats xp level streak badges mastery",
        badge: `Lv ${lv.level} · ${streak}d`,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <BarChart3 className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: go("/study"),
      },
      {
        id: "act-home",
        group: "Quick Actions",
        title: "Go to Home Workspace",
        subtitle: "All notebooks & daily study overview",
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
        group: "Quick Actions",
        title: "Settings",
        subtitle: "AI models, Gemini key, voice & data",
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
      const cardsCount = (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0);
      return {
        id: `nb-${nb.id}`,
        group: "Notebooks",
        title: nb.title,
        subtitle: nb.subject || `${nb.maps.length} ${nb.maps.length === 1 ? "diagram" : "diagrams"}`,
        keywords: `notebook ${nb.title} ${nb.subject ?? ""} ${nb.maps.map((m) => m.title).join(" ")}`,
        badge: cardsCount > 0 ? `${cardsCount} items` : undefined,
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
        title: "Switch to Dark Theme",
        subtitle: "Obsidian Dark flagship workspace",
        keywords: "theme dark mode night obsidian appearance",
        activeState: currentTheme === "dark",
        badge: currentTheme === "dark" ? "Active" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Moon className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("dark"),
      },
      {
        id: "theme-light",
        group: "Appearance",
        title: "Switch to Light Theme",
        subtitle: "Crisp Pearl Light reading surface",
        keywords: "theme light mode day pearl appearance",
        activeState: currentTheme === "light",
        badge: currentTheme === "light" ? "Active" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Sun className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("light"),
      },
      {
        id: "theme-system",
        group: "Appearance",
        title: "Match System Theme",
        subtitle: "Follow your operating system polarity",
        keywords: "theme system auto device os appearance",
        activeState: currentTheme === "system",
        badge: currentTheme === "system" ? "Active" : undefined,
        icon: (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-text">
            <Monitor className="size-3.5" strokeWidth={1.85} aria-hidden />
          </span>
        ),
        onSelect: pickTheme("system"),
      },
    ];

    return [...quickActions, ...notebookItems, ...appearanceItems];
  }, [notebooks, due, lv.level, streak, currentTheme, onOpenChange, router]);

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

  const groups: ("Quick Actions" | "Notebooks" | "Appearance")[] = ["Quick Actions", "Notebooks", "Appearance"];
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
        style={{
          backgroundImage: "radial-gradient(85% 110px at 50% 0%, var(--accent-soft), transparent)",
        }}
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
            placeholder="Search notebooks, actions, or theme…"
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
            className="kbd cursor-pointer transition-colors hover:text-text"
            aria-label="Close command palette"
          >
            ESC
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} role="listbox" aria-label="Commands" className="max-h-[min(24rem,56vh)] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
              <p className="ui text-[0.875rem] font-medium text-text">No matching commands or notebooks</p>
              <p className="ui text-[0.8125rem] text-muted">Try searching for &ldquo;review&rdquo;, &ldquo;new&rdquo;, or &ldquo;dark&rdquo;.</p>
            </div>
          ) : (
            groups.map((group) => {
              const groupItems = filtered.filter((i) => i.group === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} className="mb-2 last:mb-0">
                  <div className="mono px-2.5 pb-1 pt-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-muted">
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
                              ? "bg-accent-soft text-text shadow-[inset_2px_0_0_var(--accent)]"
                              : "text-text hover:bg-surface-2/70",
                          )}
                        >
                          {item.icon}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.875rem] font-medium leading-snug">{item.title}</span>
                            {item.subtitle && (
                              <span className="block truncate text-[0.75rem] text-text-2">{item.subtitle}</span>
                            )}
                          </span>
                          {item.badge && (
                            <span
                              className={cn(
                                "mono shrink-0 rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-medium",
                                item.activeState
                                  ? "border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-accent-soft text-accent"
                                  : "border-border bg-surface-2 text-text-2",
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                          {active && (
                            <span className="kbd inline-flex items-center gap-0.5 text-accent" aria-hidden>
                              <CornerDownLeft className="size-2.5" strokeWidth={2.25} />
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

        {/* Footer Hints */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-2/55 px-4 py-2 text-[0.75rem] text-muted">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd>
              <span className="ml-0.5">Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd">↵</kbd>
              <span className="ml-0.5">Select</span>
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <kbd className="kbd">ESC</kbd>
              <span className="ml-0.5">Close</span>
            </span>
          </div>
          <span className="mono text-[0.6875rem] text-muted">{filtered.length} commands</span>
        </div>
      </div>
    </div>
  );
}
