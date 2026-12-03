"use client";
import { noteStudy } from "@/lib/methods";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flame, Layers, Zap } from "@/components/Icon3D";
import { AppShell } from "@/components/AppShell";
import { Checkpoint, FactCard, FlipCard, MythCard, QACard, QuickCard, TrueFalseCard, WhichCard, type CardProps, type Grade } from "@/components/feed/FeedCards";
import { ButtonLink, Spinner } from "@/components/ui";
import { buildFeed, feedItemId, type FeedCard } from "@/lib/feed";
import { fx } from "@/lib/fx";
import { applyLinkReview, applyMythReview } from "@/lib/notebook";
import { schedule } from "@/lib/srs";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { Rating } from "@/lib/types";
import { cn, currentStreak, recordStudy } from "@/lib/util";
import { xpFor } from "@/lib/xp";

type Item = { type: "card"; card: FeedCard } | { type: "checkpoint"; key: string };
const BATCH = 12;
const CHECK_EVERY = 10;
const RATING: Record<Grade, Rating> = { again: 1, good: 3, easy: 4 };

/** Practice Feed: full-screen keyboard & swipe cards, one at a time. */
export default function FeedPage() {
  return (
    <Suspense
      fallback={
        <AppShell immersive>
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        </AppShell>
      }
    >
      <Feed />
    </Suspense>
  );
}

function Feed() {
  const { notebooks: all, profile, updateNotebook, updateProfile, ready } = useLinkly();
  const only = useSearchParams().get("nb");
  const notebooks = useMemo(() => (only ? all.filter((n) => n.id === only) : all), [all, only]);
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const [score, setScore] = useState({ answered: 0, right: 0, xp: 0, run: 0 });
  const [coach, setCoach] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read a per-device flag after mount
      setCoach(!localStorage.getItem("linkly-feed-coached"));
    } catch {
      /* private mode: no hint */
    }
  }, []);
  useEffect(() => {
    if (!coach || score.answered === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hide the hint once they've got it
    setCoach(false);
    try {
      localStorage.setItem("linkly-feed-coached", "1");
    } catch {
      /* fine */
    }
  }, [coach, score.answered]);

  const seenRef = useRef(new Set<string>());
  const madeRef = useRef(0);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const scrollerRef = useRef<HTMLDivElement>(null);
  const booksRef = useRef(notebooks);
  useEffect(() => {
    booksRef.current = notebooks;
  });

  const more = useCallback(() => {
    const cards = buildFeed(booksRef.current, profile, { seed, count: BATCH, offset: madeRef.current, seen: seenRef.current });
    if (!cards.length) return;
    const next: Item[] = [];
    for (const c of cards) {
      madeRef.current++;
      const id = feedItemId(c);
      if (id) seenRef.current.add(id);
      next.push({ type: "card", card: c });
      if (madeRef.current % CHECK_EVERY === 0) next.push({ type: "checkpoint", key: `cp-${madeRef.current}` });
    }
    setItems((cur) => [...cur, ...next]);
  }, [profile, seed]);

  useEffect(() => {
    if (ready && madeRef.current === 0) more();
  }, [ready, more]);

  const total = notebooks.reduce((n, nb) => n + (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0) + nb.maps.reduce((k, m) => k + m.links.length, 0), 0);
  useEffect(() => {
    if (ready && total > 0 && items.length === 0) more();
  }, [ready, total, items.length, more]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const i = Math.round(el.scrollTop / el.clientHeight);
      setActive(i);
      if (i > items.length - 5) more();
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [items.length, more]);

  const next = useCallback(() => {
    const el = document.getElementById("feed-scroller");
    if (el) el.scrollTo({ top: (Math.round(el.scrollTop / el.clientHeight) + 1) * el.clientHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next]);

  const count = (right: boolean) => {
    const bonus = right ? Math.min(5, Math.max(0, score.run - 1)) : 0;
    setScore((s) => ({ answered: s.answered + 1, right: s.right + (right ? 1 : 0), xp: s.xp + xpFor(right, s.run), run: right ? s.run + 1 : 0 }));
    return bonus;
  };

  const onGrade: CardProps["onGrade"] = (card, grade) => {
    const rating = RATING[grade];
    const right = rating >= 3;
    const xp = count(right);
    fx(right ? "right" : "wrong");
    if (card.kind === "card") {
      const now = new Date();
      updateNotebook(card.nbId, (cur) => ({
        ...cur,
        updatedAt: now.toISOString(),
        flashcards: (cur.flashcards ?? []).map((c) => (c.id === card.cardId ? { ...c, card: schedule(c.card, rating, now) } : c)),
      }));
      updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: right ? 1 : 0, xp }), "cards", [{ id: card.cardId, right }]));
      return;
    }
    if (card.kind !== "flip" && card.kind !== "truefalse") return;
    let starsLit = 0;
    updateNotebook(card.nbId, (cur) => {
      const r = applyLinkReview(cur, card.mapId, card.linkId, { rating, hintsUsed: 0, revealed: rating === 1 });
      starsLit = r.starsLit;
      return r.nb;
    });
    updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: right ? 1 : 0, starsLit, xp }), card.kind === "flip" ? "cards" : "truefalse", [{ id: card.linkId, right }]));
  };

  const onAnswer: CardProps["onAnswer"] = (card, right) => {
    const xp = count(right);
    fx(right ? "right" : "wrong");
    if (card.kind === "myth") {
      let busted = false;
      updateNotebook(card.nbId, (cur) => {
        const r = applyMythReview(cur, card.mythId, right);
        busted = r.busted;
        return r.nb;
      });
      updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: right ? 1 : 0, mythsBusted: busted ? 1 : 0, xp }), "truefalse", [{ id: card.mythId, right }]));
    } else updateProfile((p) => recordStudy(p, { reviews: 1, correct: right ? 1 : 0, xp }));
  };

  const onQuick: CardProps["onQuick"] = (_card, right) => void count(right);

  const streak = currentStreak(profile);
  const empty = ready && total === 0;
  const making = notebooks.some((n) => n.pending?.length);

  return (
    <AppShell immersive>
      {empty ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
          {making ? (
            <>
              <Spinner className="size-6 text-accent" />
              <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Writing your cards…</h1>
              <p className="max-w-xs text-[0.9375rem] text-text-2">Practice starts automatically as soon as the first cards arrive.</p>
            </>
          ) : (
            <>
              <div data-hue="5" className="emblem-hue flex size-14 items-center justify-center rounded-2xl">
                <Layers className="size-6" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight">Practice starts with your notes.</h1>
              <p className="max-w-xs text-[0.9375rem] text-text-2">Add notes and Stickwell turns them into spaced flashcards and rapid-fire quizzes.</p>
              <ButtonLink href="/new" size="lg" className="btn-accent mt-2 rounded-xl">
                Add notes
              </ButtonLink>
            </>
          )}
        </div>
      ) : (
        <div className="relative h-full">
          <h1 className="sr-only">Practice</h1>
          {/* Live sitting HUD */}
          <div className={cn("ui pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center", coach && "hidden")}>
            <span
              className="glass flex items-center gap-3 rounded-pill px-3.5 py-1.5 text-[0.75rem] font-medium shadow-xs"
              role="status"
              aria-label={`${score.xp} points this sitting`}
            >
              <span className="mono flex items-center gap-1 font-semibold text-text">
                <Zap className="size-3.5 fill-[#f59e0b] text-warn" strokeWidth={2} aria-hidden="true" /> {score.xp} XP
              </span>
              {score.run >= 2 && (
                <>
                  <span className="h-3 w-px bg-border" aria-hidden="true" />
                  <span key={score.run} className="mono animate-bump font-semibold text-duo-text">
                    {score.run} in a row
                  </span>
                </>
              )}
              <span className="h-3 w-px bg-border" aria-hidden="true" />
              <span className="mono flex items-center gap-1 font-semibold text-text-2">
                <Flame className={cn("size-3.5", streak > 0 && "fill-[#f97316] text-[#f97316]")} strokeWidth={2} aria-hidden="true" /> {streak}
              </span>
            </span>
          </div>

          {coach && (
            <div className="ui pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center px-4">
              <p className="glass animate-rise max-w-full whitespace-nowrap rounded-xl px-3 py-1.5 text-center text-[0.6875rem] sm:px-3.5 sm:py-2 sm:text-[0.75rem] leading-snug text-text-2 shadow-sm sm:max-w-none">
                <span className="sm:hidden">Swipe up: next · right: knew it · left: again</span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <kbd className="kbd">Space</kbd> flip · <kbd className="kbd">←</kbd> again · <kbd className="kbd">→</kbd> knew it · <kbd className="kbd">↓</kbd> next
                </span>
              </p>
            </div>
          )}

          <div
            id="feed-scroller"
            ref={scrollerRef}
            className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none]"
            aria-label="Cards"
            role="feed"
          >
            {items.map((it, i) => (
              <section
                key={it.type === "card" ? it.card.key : it.key}
                className="flex h-full snap-start snap-always items-stretch justify-center px-4 pb-6 pt-14"
                aria-posinset={i + 1}
                aria-setsize={-1}
                role="article"
              >
                <div className="flex w-full max-w-md flex-col lg:max-w-lg">
                  {it.type === "checkpoint" ? (
                    <Checkpoint answered={score.answered} right={score.right} streak={streak} xp={score.xp} active={i === active} />
                  ) : (
                    renderCard(it.card, { active: i === active, onGrade, onAnswer, onQuick, onNext: next, run: score.run })
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}

function renderCard(card: FeedCard, p: CardProps) {
  switch (card.kind) {
    case "flip":
      return <FlipCard card={card} {...p} />;
    case "truefalse":
      return <TrueFalseCard card={card} {...p} />;
    case "which":
      return <WhichCard card={card} {...p} />;
    case "myth":
      return <MythCard card={card} {...p} />;
    case "fact":
      return <FactCard card={card} {...p} />;
    case "card":
      return <QACard card={card} {...p} />;
    case "quick":
      return <QuickCard card={card} {...p} />;
  }
}
