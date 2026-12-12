"use client";
// Match: pair each key term with its meaning, against the clock. All twelve tiles fit the window.
import Link from "next/link";
import { noteStudy } from "@/lib/methods";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { Icon3D } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { Finish, pill, quietPill, Stage } from "@/components/practice/Stage";
import { rng } from "@/lib/feed";
import { fx } from "@/lib/fx";
import { maskTerm, typable } from "@/lib/pop";
import { SessionBar } from "@/components/study/SessionBar";
import { useLinkly } from "@/lib/store/StoreProvider";
import { asSentence, cn, recordStudy, typeset } from "@/lib/util";

/** The clock, read in handlers and timers only (never while rendering). */
const nowMs = () => Date.now();

const PAIRS = 6;
const BEST_KEY = "linkly-match-best";

interface Tile {
  id: string;
  pair: string;
  side: "term" | "meaning";
  text: string;
  /** The whole meaning, when the tile shows the start of it. */
  full: string;
}

const shuffled = <T,>(xs: T[], rand: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** A long meaning is cut where a clause ends, so the tile still reads as a whole sentence; failing that, at a word. */
const short = (t: string, n = 110) => {
  if (t.length <= n) return t;
  const cut = [...t.slice(0, n).matchAll(/,\s|\s(?:from|which|that|through|so|because|when|while)\s/g)]
    .map((m) => m.index)
    .filter((i) => i >= 40)
    .pop();
  return cut ? `${t.slice(0, cut).replace(/[\s,;:]+$/, "")}.` : `${t.slice(0, n).replace(/\s+\S*$/, "")}…`;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Game() {
  const { notebooks, updateProfile, ready } = useLinkly();
  const only = useSearchParams().get("nb");
  const exit = only ? `/nb/${only}/study` : "/home";
  const [round, setRound] = useState(0);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const pool = useMemo(() => {
    // The same term (or meaning) from two notebooks would make two tiles that both fit: keep the first.
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
    const terms = new Set<string>();
    const meanings = new Set<string>();
    return notebooks
      .filter((n) => !only || n.id === only)
      .flatMap((n) => (n.flashcards ?? []).filter(typable).map((c) => ({ id: c.id, term: c.front.trim(), meaning: maskTerm(c.back, c.front) })))
      .filter((p) => {
        const t = norm(p.term);
        const m = norm(p.meaning);
        if (terms.has(t) || meanings.has(m)) return false;
        terms.add(t);
        meanings.add(m);
        return true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, only, notebooks.length]);
  const tiles = useMemo<Tile[]>(() => {
    const rand = rng(seed + round * 101);
    const picked = shuffled(pool, rand).slice(0, PAIRS);
    return shuffled(
      picked.flatMap((p) => [
        { id: `${p.id}-t`, pair: p.id, side: "term" as const, text: typeset(p.term), full: typeset(p.term) },
        { id: `${p.id}-m`, pair: p.id, side: "meaning" as const, text: typeset(asSentence(short(p.meaning))), full: typeset(asSentence(p.meaning)) },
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
        updateProfile((p) =>
          noteStudy(
            recordStudy(p, { reviews: pairs, correct: Math.max(0, pairs - misses) }),
            "match",
            [...next].map((id) => ({ id })),
          ),
        );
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
      <Stage disc={false}>
        <SessionBar back={exit} title="" />
        <Finish
          icon="puzzle"
          hue={2}
          title="Match needs a few key terms"
          line="Add notes and their key terms turn up here."
          actions={
            <Link href="/new" className={pill}>
              Add notes
            </Link>
          }
        />
      </Stage>
    );
  }

  const record = best !== null && elapsed <= best;
  return (
    <Stage wide hue={3} disc={!done}>
      <header className="ui flex shrink-0 items-center gap-3 py-2">
        <Link href={exit} aria-label="Close" className="frost flex size-10 shrink-0 items-center justify-center rounded-full text-text-2 transition-colors hover:text-text">
          <X className="size-4.5" strokeWidth={1.85} aria-hidden="true" />
        </Link>
        <h1 className="mr-auto text-[1.5rem] sm:text-[1.75rem]">Match</h1>
        {!done && (
          <>
            <span className={cn("shrink-0 text-[0.875rem] tabular-nums text-text-2", start === null && "max-sm:hidden")}>
              {start === null ? "Starts on your first tap" : `${matched.size} of ${pairs} paired`}
            </span>
            {best !== null && <span className="hidden shrink-0 text-[0.875rem] tabular-nums text-text-2 sm:inline">Best {secs(best)}</span>}
            <span className="inline-flex min-w-20 shrink-0 items-center justify-end gap-1.5 text-[1.0625rem] font-medium tabular-nums" role="timer" aria-live="off">
              <Icon3D name="clock" className="size-6" />
              {secs(elapsed)}
            </span>
          </>
        )}
      </header>

      {done ? (
        <Finish
          role="status"
          className="mx-auto max-w-2xl"
          icon={record ? "trophy" : "puzzle"}
          hue={2}
          celebrate
          title={secs(elapsed)}
          line={`${record ? "Your best yet. " : ""}${misses ? `${misses} ${misses === 1 ? "miss" : "misses"}, two seconds each.` : "No misses."}${!record && best !== null ? ` Best ${secs(best)}.` : ""}`}
          actions={
            <>
              <Link href={only ? `/feed?nb=${only}` : "/feed"} className={quietPill}>
                Practice
              </Link>
              <button type="button" onClick={again} className={pill}>
                Play again
              </button>
            </>
          }
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-center pt-2">
          <ul
            className={cn(
              "grid max-h-[46rem] min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2 sm:gap-3 lg:max-h-[40rem]",
              // Rows always come out full: 12 tiles sit 3 or 4 across, 10 sit 5 across, 8 sit 4 across, 6 sit 3 across.
              tiles.length % 4 === 0 ? (tiles.length % 3 === 0 ? "sm:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-4") : tiles.length % 5 === 0 ? "sm:grid-cols-5" : "sm:grid-cols-3",
            )}
            aria-label="Tiles"
          >
            {tiles.map((t) => {
              const gone = matched.has(t.pair);
              const isPicked = picked === t.id;
              const isWrong = wrong.includes(t.id);
              // Keep button textContent strictly equal to {t.text} for E2E exact regex matching
              return (
                <li key={t.id} className="min-h-0">
                  <button
                    type="button"
                    onClick={() => tap(t)}
                    disabled={gone}
                    aria-pressed={isPicked}
                    title={t.full === t.text ? undefined : t.full}
                    data-state={gone ? "right" : isWrong ? "wrong" : isPicked ? "picked" : undefined}
                    className={cn(
                      "tile-duo ui flex size-full items-center justify-center overflow-hidden px-3 py-2 text-center duration-200 sm:px-5",
                      t.side === "term" ? "serif text-[1.1875rem] leading-[1.15] sm:text-[1.5rem]" : "text-[0.8125rem] leading-[1.3] sm:text-[0.9375rem] sm:leading-snug",
                      gone && "pointer-events-none scale-95 opacity-0",
                      isWrong && "animate-shake",
                    )}
                  >
                    <span className={cn(t.side === "meaning" && "line-clamp-4 sm:line-clamp-5")}>{t.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Stage>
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
