"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Flame } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Checkpoint, FactCard, FlipCard, MythCard, QACard, TrueFalseCard, WhichCard, type CardProps, type Grade } from "@/components/feed/FeedCards";
import { ButtonLink, Spinner } from "@/components/ui";
import { buildFeed, type FeedCard } from "@/lib/feed";
import { applyLinkReview, applyMythReview } from "@/lib/notebook";
import { schedule } from "@/lib/srs";
import { useLinkly } from "@/lib/store/StoreProvider";
import type { Rating } from "@/lib/types";
import { currentStreak, dayKey, recordStudy } from "@/lib/util";

type Item = { type: "card"; card: FeedCard } | { type: "checkpoint"; key: string };
const BATCH = 12;
const CHECK_EVERY = 10;
const RATING: Record<Grade, Rating> = { again: 1, good: 3, easy: 4 };

/** The Feed: full-screen cards, one at a time. Swipe up for the next; swipe left or right to answer. */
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
  // ?nb=<id> keeps the feed to one notebook (e.g. "Swipe flashcards" on its Study tab).
  const only = useSearchParams().get("nb");
  const notebooks = useMemo(() => (only ? all.filter((n) => n.id === only) : all), [all, only]);
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const [score, setScore] = useState({ answered: 0, right: 0 });
  // A one-time hint on how the feed works, until the first answer.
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
  // It sits over the card's buttons: fade it after a few seconds (it comes back next visit until the first answer).
  useEffect(() => {
    if (!coach) return;
    const t = setTimeout(() => setCoach(false), 6000);
    return () => clearTimeout(t);
  }, [coach]);
  const seenRef = useRef(new Set<string>());
  const madeRef = useRef(0);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const scrollerRef = useRef<HTMLDivElement>(null);
  const booksRef = useRef(notebooks);
  useEffect(() => {
    booksRef.current = notebooks;
  });

  // Cards are made a batch at a time, from the notebooks as they are now (so a card just answered moves back).
  const more = useCallback(() => {
    const cards = buildFeed(booksRef.current, profile, { seed, count: BATCH, offset: madeRef.current, seen: seenRef.current });
    if (!cards.length) return;
    const next: Item[] = [];
    for (const c of cards) {
      madeRef.current++;
      if ("linkId" in c) seenRef.current.add(c.linkId);
      else if (c.kind === "card") seenRef.current.add(c.cardId);
      next.push({ type: "card", card: c });
      if (madeRef.current % CHECK_EVERY === 0) next.push({ type: "checkpoint", key: `cp-${madeRef.current}` });
    }
    setItems((cur) => [...cur, ...next]);
  }, [profile, seed]);

  useEffect(() => {
    // The first batch once the notebooks are loaded.
    if (ready && madeRef.current === 0) more();
  }, [ready, more]);

  // Which card fills the screen; top up the feed before it runs out.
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
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next]);

  const count = (right: boolean) => setScore((s) => ({ answered: s.answered + 1, right: s.right + (right ? 1 : 0) }));

  const onGrade: CardProps["onGrade"] = (card, grade) => {
    const rating = RATING[grade];
    if (card.kind === "card") {
      const now = new Date();
      updateNotebook(card.nbId, (cur) => ({
        ...cur,
        updatedAt: now.toISOString(),
        flashcards: (cur.flashcards ?? []).map((c) => (c.id === card.cardId ? { ...c, card: schedule(c.card, rating, now) } : c)),
      }));
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: rating >= 3 ? 1 : 0 }));
      count(rating >= 3);
      return;
    }
    if (card.kind !== "flip" && card.kind !== "truefalse") return;
    let starsLit = 0;
    updateNotebook(card.nbId, (cur) => {
      const r = applyLinkReview(cur, card.mapId, card.linkId, { rating, hintsUsed: 0, revealed: rating === 1 });
      starsLit = r.starsLit;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: rating >= 3 ? 1 : 0, starsLit }));
    count(rating >= 3);
  };

  const onAnswer: CardProps["onAnswer"] = (card, right) => {
    if (card.kind === "myth") {
      let busted = false;
      updateNotebook(card.nbId, (cur) => {
        const r = applyMythReview(cur, card.mythId, right);
        busted = r.busted;
        return r.nb;
      });
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: right ? 1 : 0, mythsBusted: busted ? 1 : 0 }));
    } else updateProfile((p) => recordStudy(p, { reviews: 1, correct: right ? 1 : 0 }));
    count(right);
  };

  const today = profile.days[dayKey()]?.reviews ?? 0;
  const streak = currentStreak(profile);
  const empty = ready && notebooks.every((n) => n.maps.every((m) => m.links.length === 0) && !n.flashcards?.length);

  return (
    <AppShell immersive>
      {empty ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-[2rem] leading-tight">
            <span className="text-muted">Your feed</span> starts with your notes.
          </h1>
          <p className="max-w-xs text-text-2">Add some notes and Linkly turns them into cards you can swipe through.</p>
          <ButtonLink href="/new" size="lg">
            Add notes
          </ButtonLink>
        </div>
      ) : (
        <div className="relative h-full">
          <h1 className="sr-only">Feed</h1>
          {/* What you've done today, always in view */}
          <div className="ui pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
            <span className="flex items-center gap-3 rounded-full bg-surface/90 px-4 py-1.5 text-[0.8125rem] font-medium shadow-sm backdrop-blur">
              <span className="tabular-nums">{today} today</span>
              <span className="h-3 w-px bg-border" aria-hidden />
              <span className="flex items-center gap-1 tabular-nums">
                <Flame className="size-3.5" strokeWidth={2} aria-hidden /> {streak}
              </span>
            </span>
          </div>
          {coach && (
            <div className="ui pointer-events-none absolute inset-x-0 bottom-28 z-10 flex justify-center px-6">
              <p className="animate-rise rounded-[22px] bg-ink px-5 py-3 text-center text-[0.875rem] leading-snug text-on-primary shadow-lg">
                <span className="sm:hidden">
                  Tap a card to check it. Swipe right if you knew it, left if not.
                  <br />
                  Swipe up for the next one.
                </span>
                <span className="hidden sm:inline">Space shows the answer. → if you knew it, ← if not. ↓ for the next card.</span>
              </p>
            </div>
          )}
          <div id="feed-scroller" ref={scrollerRef} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none]" aria-label="Cards" role="feed">
            {items.map((it, i) => (
              <section key={it.type === "card" ? it.card.key : it.key} className="flex h-full snap-start snap-always items-stretch justify-center px-4 pb-6 pt-14" aria-posinset={i + 1} aria-setsize={-1} role="article">
                <div className="flex w-full max-w-md flex-col">
                  {it.type === "checkpoint" ? (
                    <Checkpoint answered={score.answered} right={score.right} streak={streak} />
                  ) : (
                    renderCard(it.card, { active: i === active, onGrade, onAnswer, onNext: next })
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
  }
}
