"use client";
// Pop quiz: every few minutes, while the student is looking around the app, one question from their own
// notes slides in as a frosted-glass Raycast card. Answering counts as a review and earns XP; "Later" dismisses.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X, Zap } from "lucide-react";
import { pickPop, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { QuickQuestion } from "./practice/QuickQuestion";

const GAP = { some: 4 * 60_000, often: 90_000 } as const;
const FIRST = 40_000;
const AT_KEY = "linkly-pop-at";

/** Ask for a pop question right now (Settings' "Try one now"). */
export function popNow() {
  window.dispatchEvent(new Event("linkly:pop"));
}

export function PopQuiz() {
  const { notebooks, profile } = useLinkly();
  const pathname = usePathname() ?? "";
  const mode = profile.popQuiz ?? "some";
  const [q, setQ] = useState<PopQuestion | null>(null);
  const [done, setDone] = useState(false);
  const [tick, setTick] = useState(0);
  const asked = useRef<string[]>([]);
  const books = useRef(notebooks);
  useEffect(() => {
    books.current = notebooks;
  });
  // Places where a question would be in the way: practising already, writing, or talking.
  const blocked = /^\/(feed|new|session|play|onboarding|nudge|login)/.test(pathname) || pathname.endsWith("/ask") || pathname.includes("/map/");

  const show = () => {
    const next = pickPop(books.current, Math.random, new Set(asked.current.slice(-8)));
    if (!next) return false;
    asked.current.push(next.key);
    setDone(false);
    setQ(next);
    try {
      sessionStorage.setItem(AT_KEY, String(Date.now()));
    } catch {
      /* fine */
    }
    return true;
  };

  useEffect(() => {
    const now = () => show();
    window.addEventListener("linkly:pop", now);
    return () => window.removeEventListener("linkly:pop", now);
  }, []);

  useEffect(() => {
    if (mode === "off" || q || blocked) return;
    let last = 0;
    try {
      last = Number(sessionStorage.getItem(AT_KEY) ?? 0);
    } catch {
      /* fine */
    }
    const wait = last ? Math.max(10_000, last + GAP[mode] - Date.now()) : FIRST;
    const t = setTimeout(() => {
      // Not while the page is in the background or the student is typing: look again shortly.
      const typing = document.activeElement?.matches("input, textarea, select, [contenteditable]");
      if (document.hidden || typing || !show()) setTick((n) => n + 1);
    }, wait);
    return () => clearTimeout(t);
  }, [mode, q, blocked, tick, pathname]);

  // Leaving for a study session puts the question away.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the question belongs to the page it popped up on
    if (blocked) setQ(null);
  }, [blocked]);

  if (!q || blocked) return null;
  const close = () => setQ(null);

  return (
    <aside
      role="dialog"
      aria-label="Pop quiz"
      data-testid="pop-quiz"
      data-hue={5}
      className="glass card-hue animate-pop-in fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md overflow-hidden rounded-2xl border border-border-strong p-5 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.45)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[24.5rem]"
    >
      {/* Top Electric Specular Hairline */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{ background: "linear-gradient(90deg, transparent, var(--accent, #7c66dc), transparent)" }}
      />

      <div className="ui mb-3.5 flex items-center gap-2 border-b border-border pb-3 text-[0.8125rem]">
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-[var(--accent-soft,var(--surface-2))] px-2.5 py-1 text-[0.75rem] font-semibold text-[color:var(--accent-text,var(--text))]">
          <Zap className="size-3.5 fill-current" strokeWidth={2} aria-hidden />
          Pop quiz
        </span>
        <span className="min-w-0 flex-1 truncate text-text-2">{q.topic}</span>
        <button
          type="button"
          onClick={close}
          aria-label={done ? "Close" : "Later"}
          className="flex h-7 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface-2 px-2.5 text-[0.75rem] font-medium text-text-2 transition-colors hover:border-border-strong hover:text-text"
        >
          {done ? <X className="size-3.5" strokeWidth={2} aria-hidden /> : "Later"}
        </button>
      </div>

      <QuickQuestion key={q.key} q={q} onAnswered={() => setDone(true)} onNext={close} nextLabel="Got it" />
    </aside>
  );
}
