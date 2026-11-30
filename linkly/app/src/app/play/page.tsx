"use client";
// Match: pair each term with its meaning, against the clock. Six pairs a round, from the student's own key terms.
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, Timer, X } from "lucide-react";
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
  const [round, setRound] = useState(0);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const pool = useMemo(
    () =>
      notebooks
        .filter((n) => !only || n.id === only)
        .flatMap((n) => (n.flashcards ?? []).filter(typable).map((c) => ({ id: c.id, term: c.front.trim(), meaning: short(maskTerm(c.back, c.front)) }))),
    // The cards on the table shouldn't reshuffle when a notebook syncs or is rescheduled.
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
        // A round counts as practice for the day (and the streak).
        updateProfile((p) => recordStudy(p, { reviews: pairs, correct: Math.max(0, pairs - misses) }));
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
        <h1 className="text-[1.75rem] leading-tight">Match needs a few key terms.</h1>
        <p className="text-text-2">Add notes and Linkly pulls out their key terms. Then come back and pair them up.</p>
        <ButtonLink href="/new" size="lg">
          Add notes
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="ui mb-4 flex items-center gap-3">
        <Link href="/home" aria-label="Close" className="flex size-9 items-center justify-center rounded-pill border border-border bg-surface hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </Link>
        <h1 className="flex-1 text-[1.5rem]">Match</h1>
        <span className="flex h-10 items-center gap-2 rounded-pill border border-border bg-surface px-4 text-[1.0625rem] font-medium tabular-nums" role="timer" aria-live="off">
          <Timer className="size-[1.125rem] text-text-2" aria-hidden /> {secs(elapsed)}
        </span>
      </header>

      {done ? (
        <div className="sheet relative flex flex-col items-center gap-3 px-6 py-12 text-center" role="status">
          <Confetti />
          <p className="ui text-text-2">{best !== null && elapsed <= best ? "A new best" : "All matched"}</p>
          <p className="font-display text-[4rem] font-extrabold leading-none tabular-nums text-duo-text">
            <span>{secs(elapsed)}</span>
          </p>
          <p className="ui text-[0.9375rem] text-text-2">
            {misses ? `${misses} ${misses === 1 ? "miss" : "misses"} (+2s each)` : "No misses"}
            {best !== null ? ` · best ${secs(best)}` : ""}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={again} className="btn-duo ui flex h-12 items-center gap-2 px-6 text-[0.875rem]">
              <RotateCcw className="size-4" aria-hidden /> Play again
            </button>
            <ButtonLink href="/feed" variant="secondary">
              Practise
            </ButtonLink>
          </div>
        </div>
      ) : (
        <>
          <p className="ui mb-3 px-1 text-[0.9375rem] text-text-2">Tap a term, then its meaning. {start === null ? "The clock starts on your first tap." : `${matched.size} of ${pairs} matched.`}</p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3" aria-label="Tiles">
            {tiles.map((t) => {
              const gone = matched.has(t.pair);
              const isPicked = picked === t.id;
              const isWrong = wrong.includes(t.id);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => tap(t)}
                    disabled={gone}
                    aria-pressed={isPicked}
                    data-state={gone ? "right" : isWrong ? "wrong" : isPicked ? "picked" : undefined}
                    className={cn(
                      "tile-duo ui flex min-h-[6.5rem] w-full items-center justify-center p-3 text-center leading-snug transition-[background-color,border-color,opacity,transform] duration-200 sm:min-h-32",
                      t.side === "term" ? "text-[1.0625rem] font-bold" : "text-[0.875rem] font-medium",
                      gone && "scale-95 opacity-0",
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
