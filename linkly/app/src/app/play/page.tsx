"use client";
// Match Speed Grid: pair each key term with its masked definition against a precision stopwatch.
import Link from "next/link";
import { noteStudy } from "@/lib/methods";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, X } from "lucide-react";
import { Puzzle, Timer, Trophy } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { Confetti } from "@/components/feed/FeedCards";
import { ButtonLink } from "@/components/ui";
import { rng } from "@/lib/feed";
import { fx } from "@/lib/fx";
import { maskTerm, typable } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn, recordStudy } from "@/lib/util";

/** The clock, read in handlers and timers only (never while rendering). */
const nowMs = () => Date.now();

const PAIRS = 6;
const BEST_KEY = "linkly-match-best";

interface Tile {
  id: string;
  pair: string;
  side: "term" | "meaning";
  text: string;
}

const shuffled = <T,>(xs: T[], rand: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const short = (t: string, n = 110) => (t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, "")}…` : t);
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Game() {
  const { notebooks, updateProfile, ready } = useLinkly();
  const only = useSearchParams().get("nb");
  const exit = only ? `/nb/${only}/study` : "/home";
  const [round, setRound] = useState(0);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const pool = useMemo(
    () =>
      notebooks
        .filter((n) => !only || n.id === only)
        .flatMap((n) => (n.flashcards ?? []).filter(typable).map((c) => ({ id: c.id, term: c.front.trim(), meaning: short(maskTerm(c.back, c.front)) }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, only, notebooks.length],
  );
  const tiles = useMemo<Tile[]>(() => {
    const rand = rng(seed + round * 101);
    const picked = shuffled(pool, rand).slice(0, PAIRS);
    return shuffled(
      picked.flatMap((p) => [
        { id: `${p.id}-t`, pair: p.id, side: "term" as const, text: p.term },
        { id: `${p.id}-m`, pair: p.id, side: "meaning" as const, text: p.meaning },
      ]),
      rand,
    );
  }, [pool, seed, round]);

  const [picked, setPicked] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [end, setEnd] = useState<number | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const pairs = tiles.length / 2;
  const done = pairs > 0 && matched.size === pairs;

  useEffect(() => {
    try {
      const b = Number(localStorage.getItem(BEST_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read a per-device record after mount
      if (b > 0) setBest(b);
    } catch {
      /* fine */
    }
  }, []);

  useEffect(() => {
    if (start === null || end !== null) return;
    const t = setInterval(() => setNow(nowMs()), 100);
    return () => clearInterval(t);
  }, [start, end]);

  // Each miss costs two seconds, so guessing isn't faster than knowing.
  const elapsed = start === null ? 0 : (end ?? now) - start + misses * 2000;

  const tap = (t: Tile) => {
    if (matched.has(t.pair) || wrong.length) return;
    if (start === null) {
      setStart(nowMs());
      setNow(nowMs());
    }
    if (!picked) return setPicked(t.id);
    if (picked === t.id) return setPicked(null);
    const first = tiles.find((x) => x.id === picked)!;
    if (first.pair === t.pair) {
      const next = new Set(matched).add(t.pair);
      setMatched(next);
      setPicked(null);
      fx(next.size === pairs ? "win" : "right");
      if (next.size === pairs) {
        const finish = nowMs();
        setEnd(finish);
        const total = finish - (start ?? finish) + misses * 2000;
        updateProfile((p) => noteStudy(recordStudy(p, { reviews: pairs, correct: Math.max(0, pairs - misses) }), "match", [...next].map((id) => ({ id }))));
        if (!best || total < best) {
          setBest(total);
          try {
            localStorage.setItem(BEST_KEY, String(total));
          } catch {
            /* fine */
          }
        }
      }
    } else {
      setWrong([picked, t.id]);
      setMisses((m) => m + 1);
      fx("wrong");
      setTimeout(() => {
        setWrong([]);
        setPicked(null);
      }, 450);
    }
  };

  const again = () => {
    setRound((r) => r + 1);
    setPicked(null);
    setMatched(new Set());
    setWrong([]);
    setMisses(0);
    setStart(null);
    setEnd(null);
  };

  if (pool.length < 3) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
        <div data-hue="3" className="emblem-hue flex size-14 items-center justify-center rounded-2xl">
          <Puzzle className="size-6" strokeWidth={1.85} aria-hidden="true" />
        </div>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Match needs a few key terms.</h1>
        <p className="text-[0.9375rem] text-text-2">Add notes and Stickwell extracts their key terms automatically. Then come back and race the clock.</p>
        <ButtonLink href="/new" size="lg" className="btn-accent mt-2 rounded-xl">
          Add notes
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl pb-12">
      <header className="ui mb-5 flex items-center gap-3 border-b border-border/70 pb-3.5">
        <Link
          href={exit}
          aria-label="Close"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.25rem] font-semibold tracking-tight sm:text-[1.375rem]">Match</h1>
        </div>
        {best !== null && !done && (
          <span className="mono hidden items-center gap-1.5 rounded-lg border border-border bg-surface-2/80 px-2.5 py-1 text-[0.75rem] text-text-2 sm:inline-flex">
            <Trophy className="size-3.5 text-warn" aria-hidden="true" />
            Best {secs(best)}
          </span>
        )}
        <span
          className="mono inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[0.875rem] font-semibold text-text"
          role="timer"
          aria-live="off"
        >
          <Timer className="size-3.5 text-accent" aria-hidden="true" /> {secs(elapsed)}
        </span>
      </header>

      {done ? (
        <div className="card-hue relative flex flex-col items-center gap-3 px-6 py-12 text-center" data-hue={1} role="status">
          <Confetti />
          <p className="mono inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2/80 px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-text-2">
            {best !== null && elapsed <= best && <Trophy className="size-3.5 text-warn" aria-hidden="true" />}
            {best !== null && elapsed <= best ? "Personal Best" : "Grid Cleared"}
          </p>
          <p className="mono mt-1 text-[3.5rem] font-semibold leading-none tracking-tight text-duo-text sm:text-[4rem]">
            <span>{secs(elapsed)}</span>
          </p>
          <p className="ui text-[0.875rem] text-text-2">
            {misses ? `${misses} ${misses === 1 ? "miss" : "misses"} (+2s penalty each)` : "Flawless run · zero misses"}
            {best !== null ? ` · best ${secs(best)}` : ""}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={again}
              className="btn-accent ui inline-flex h-11 items-center gap-2 rounded-xl px-6 text-[0.875rem] font-semibold transition-all active:scale-[0.98]"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Play again
            </button>
            <ButtonLink href={only ? `/feed?nb=${only}` : "/feed"} variant="secondary" className="rounded-xl">
              Practise
            </ButtonLink>
          </div>
        </div>
      ) : (
        <>
          <div className="ui mb-3.5 flex items-center justify-between gap-2 px-0.5 text-[0.8125rem] text-text-2">
            <span>Tap a term and its matching definition. {start === null ? "Timer starts on first tap." : ""}</span>
            <span className="mono shrink-0 font-medium text-text">
              {matched.size}/{pairs}
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3" aria-label="Tiles">
            {tiles.map((t) => {
              const gone = matched.has(t.pair);
              const isPicked = picked === t.id;
              const isWrong = wrong.includes(t.id);
              // Keep button textContent strictly equal to {t.text} for E2E exact regex matching
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => tap(t)}
                    disabled={gone}
                    aria-pressed={isPicked}
                    data-state={gone ? "right" : isWrong ? "wrong" : isPicked ? "picked" : undefined}
                    className={cn(
                      "tile-duo ui relative flex min-h-[6.75rem] w-full items-center justify-center p-3.5 text-center leading-snug transition-[background-color,border-color,opacity,transform,box-shadow] duration-200 sm:min-h-32",
                      t.side === "term" ? "font-display text-[1rem] font-semibold tracking-tight text-text" : "text-[0.84375rem] font-normal text-text-2",
                      gone && "pointer-events-none scale-95 opacity-0",
                      isWrong && "animate-shake",
                    )}
                  >
                    {t.text}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export default function PlayPage() {
  return (
    <AppShell focus>
      <Suspense fallback={null}>
        <Game />
      </Suspense>
    </AppShell>
  );
}
