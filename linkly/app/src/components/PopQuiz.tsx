"use client";
// Pop quiz: every few minutes, while the student is looking around the app, one question from their own
// notes slides in on a small sheet of glass. Answering counts as a review and earns XP; "Later" dismisses.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon3D } from "@/components/Icon3D";
import { pickPop, type PopQuestion } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";
import { QuickQuestion } from "./practice/QuickQuestion";
import { textButton } from "./practice/Stage";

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
      // Not while the page is in the background, the student is typing or a test on the page is running
      // (a diagram's Test me): look again shortly.
      const typing = document.activeElement?.matches("input, textarea, select, [contenteditable]");
      const studying = !!document.querySelector("[data-studying]");
      if (document.hidden || typing || studying || !show()) setTick((n) => n + 1);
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
      className="frost dock animate-pop-in fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[1.75rem] p-5 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[25rem]"
    >
      <div className="mb-3 flex items-center gap-2.5">
        <Icon3D name="bolt" className="size-8" />
        <span className="min-w-0 flex-1 truncate text-[0.875rem] text-text-2">Pop quiz, {q.topic}</span>
        {/* Once it is answered, the button under the verdict closes it. */}
        {!done && (
          <button type="button" onClick={close} className={cn(textButton, "-mr-2")}>
            Later
          </button>
        )}
      </div>

      <QuickQuestion key={q.key} q={q} onAnswered={() => setDone(true)} onNext={close} nextLabel="Got it" />
    </aside>
  );
}
