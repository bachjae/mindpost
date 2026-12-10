"use client";
// Practice: what's waiting, the ways to do it, and (folded away) everything made from the notes.
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Art3D, type Art3DName } from "@/components/Art3D";
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { RecapCard } from "@/components/ask/RecapCard";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { Spinner } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { flashcardsFor, quizFor } from "@/lib/ai/client";
import { dueByDay, IDEA_LABEL, ideaCounts, ideasOf, learnerFor, type Idea } from "@/lib/learner";
import { examPlan } from "@/lib/plan";
import { addStudyCards, quizCards, setExamDate, studyText } from "@/lib/notebook";
import { typable } from "@/lib/pop";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, dueCards, dueQuiz, examPace, newCards, newQuiz, unseenLinks } from "@/lib/srs";
import { practiceCounts } from "@/lib/pop";
import type { Notebook, Recap } from "@/lib/types";
import { addDays, cn, dayKey } from "@/lib/util";
import { dueText } from "@/components/study/RecallCard";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export default function StudyPage() {
  const { id } = useRouteParams();
  const { getNotebook, updateNotebook, profile, ready } = useLinkly();
  const nb = getNotebook(id);
  const [n, setN] = useState(10);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const counts = practiceCounts([nb], profile);
  const linkCount = nb.maps.reduce((k, m) => k + m.links.length, 0);
  const days = daysUntilExam(nb);
  const upcoming = days !== null && days >= 0;
  const unseen = unseenLinks(nb).length;
  const exams = [...(nb.exams ?? [])].reverse();
  const terms = (nb.flashcards ?? []).filter(typable).length;
  const feedTotal = (nb.flashcards?.length ?? 0) + (nb.quiz?.length ?? 0) + linkCount;
  const anything = feedTotal > 0;

  const ways: { href: string; art: Art3DName; label: string; short?: string; sub: string; hue: number; off: boolean }[] = [
    { href: `/feed?nb=${nb.id}`, art: "cards", label: "Flashcards", sub: anything ? "Flip and swipe" : "Needs cards", hue: 1, off: !anything },
    { href: `/session?mode=lesson&nb=${nb.id}`, art: "books", label: "Learn", sub: nb.guide ? "Step by step" : "No study notes", hue: 2, off: !nb.guide },
    { href: `/play?nb=${nb.id}`, art: "puzzle", label: "Match", sub: terms >= 3 ? "Pair the terms" : "Needs 3 terms", hue: 3, off: terms < 3 },
    { href: `/session?nb=${nb.id}`, art: "notes", label: "Write it out", sub: linkCount ? "In your words" : nb.maps.length ? "Needs linked ideas" : "Needs a diagram", hue: 0, off: !linkCount },
    {
      href: nb.maps.length === 1 ? `/session?mode=explain&nb=${nb.id}&map=${nb.maps[0].id}` : "#explain",
      art: "bubble",
      label: "Explain it back",
      short: "Explain",
      sub: nb.maps.length ? "Find your gaps" : "Needs a diagram",
      hue: 5,
      off: !nb.maps.length,
    },
    {
      href: `/session?mode=exam&nb=${nb.id}&n=${n}`,
      art: "calendar",
      label: "Practice exam",
      short: "Exam",
      sub: nb.maps.some((m) => m.concepts.length > 0) ? `${n} questions` : "Needs a diagram",
      hue: 4,
      off: !nb.maps.some((m) => m.concepts.length > 0),
    },
  ];

  const planNote = upcoming ? (days === 0 ? "Today" : `In ${days} ${days === 1 ? "day" : "days"}`) : exams[0] ? `Last practice ${Math.round((exams[0].score / exams[0].total) * 100)}%` : "Set a date";

  return (
    <AppShell>
      <NotebookHeader nb={nb} practise={false} />

      <section aria-labelledby="practise-h" className="lens quiet flex items-center gap-2.5 rounded-[1.5rem] p-3 sm:gap-4 sm:px-5 sm:py-5 short:py-3.5 tiny:py-2.5">
        <Icon3D name="bolt" className="size-9 sm:size-12 tiny:size-10" />
        <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
          <h2 id="practise-h" className="serif text-[1.375rem] sm:text-[2rem]">
            {counts.waiting ? `${counts.waiting} to review` : anything ? "Nothing is due" : "Getting your practice ready"}
          </h2>
          <p className="text-[0.875rem] text-text-2 sm:text-[0.9375rem]">
            {counts.waiting ? `About ${Math.max(1, Math.round(counts.waiting * 0.4))} min` : anything ? "An extra round still counts" : "Cards and questions are on their way"}
          </p>
        </div>
        <Link
          href={`/review?nb=${nb.id}`}
          className="inline-flex h-11 shrink-0 items-center rounded-full bg-primary px-4 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover min-[24rem]:px-5 sm:h-12 sm:px-8"
        >
          {counts.waiting ? "Start review" : "Review anyway"}
        </Link>
      </section>

      <ul aria-label="More ways to practice" className="mt-3 grid auto-rows-fr grid-cols-3 gap-2 sm:mt-4 sm:gap-3 lg:grid-cols-6 tiny:mt-3">
        {ways.map(({ href, art, label, short, sub, hue, off }) => {
          const tile = (
            <span
              data-hue={hue}
              className={cn(
                "lens flex h-full min-h-27 flex-col items-center rounded-[1.25rem] px-1.5 pb-3 pt-2.5 text-center [--d:7rem]! [--x:50%]! [--y:0%]! sm:min-h-42 sm:rounded-[1.5rem] sm:px-2.5 sm:pb-4 short:min-h-36 short:pb-3.5 tiny:min-h-32 tiny:pb-3",
                off && "quiet",
              )}
            >
              <Art3D
                name={art}
                className={cn(
                  "mb-auto size-14 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 sm:size-24 short:size-20 tiny:size-16",
                  off && "opacity-35 grayscale",
                )}
              />
              <span className={cn("mt-1 text-[0.875rem] font-semibold leading-tight tracking-[-0.01em] sm:text-[0.9375rem]", off && "font-medium text-text-2")}>
                {short ? (
                  <>
                    <span className="sm:hidden">{short}</span>
                    <span className="max-sm:hidden">{label}</span>
                  </>
                ) : (
                  label
                )}
              </span>
              <span className={cn("mt-0.5 text-[0.8125rem] leading-tight", off ? "text-muted" : "text-text-2")}>{sub}</span>
            </span>
          );
          const cls = "group block h-full rounded-[1.25rem] sm:rounded-[1.5rem]";
          return (
            <li key={label}>
              {off ? (
                <Link href="#" aria-label={label} aria-disabled tabIndex={-1} className={cn(cls, "pointer-events-none")}>
                  {tile}
                </Link>
              ) : href === "#explain" ? (
                <a href={href} aria-label={label} onClick={() => openFold("explain")} className={cls}>
                  {tile}
                </a>
              ) : (
                <Link href={href} aria-label={label} className={cls}>
                  {tile}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {/* Where you stand, and what was made from the notes. One line opens at a time. */}
      <div className="mt-3 grid items-start gap-3 sm:mt-4 lg:grid-cols-2 tiny:mt-3">
        <div className="lens quiet divide-y divide-border overflow-hidden rounded-[1.5rem]">
          <WeakSpots nb={nb} />
          <Fold id="plan" icon="calendar" title="Exam plan" note={planNote}>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
                <label htmlFor="exam-date">Exam date</label>
                <input
                  id="exam-date"
                  type="date"
                  min={dayKey()}
                  value={nb.examDate ?? ""}
                  onChange={(e) => updateNotebook(nb.id, (cur) => setExamDate(cur, e.target.value || undefined))}
                  className="ml-auto h-10 min-w-0 rounded-full bg-[var(--track)] px-3 text-[0.875rem] sm:px-4 sm:text-[0.9375rem]"
                />
                {nb.examDate && (
                  <button
                    type="button"
                    className="h-10 text-[0.875rem] text-text-2 underline underline-offset-4 hover:text-text"
                    onClick={() => updateNotebook(nb.id, (cur) => setExamDate(cur, undefined))}
                  >
                    Clear
                  </button>
                )}
              </div>
              <Plan nb={nb} />
              {nb.examDate && upcoming && unseen > 0 && (
                <p className="text-text-2">
                  {unseen} connections still to learn: about {examPace(nb)} a day.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="max-sm:hidden">Practice exam</span>
                <span role="group" aria-label="Practice exam length" className="inline-flex rounded-full bg-[var(--track)] p-1 sm:ml-auto">
                  {[5, 10, 15].map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={n === k}
                      onClick={() => setN(k)}
                      className={cn("h-8 rounded-full px-3.5 text-[0.875rem] tabular-nums", n === k ? "bg-surface font-semibold shadow-[var(--shadow)]" : "text-text-2")}
                    >
                      {k}
                    </button>
                  ))}
                </span>
                <Link
                  href={`/session?mode=exam&nb=${nb.id}&n=${n}`}
                  aria-label={`Start a ${n} question practice exam, about ${Math.round((n * 75) / 60)} minutes`}
                  className="inline-flex h-10 items-center font-medium underline decoration-border-strong underline-offset-4 hover:decoration-text"
                >
                  Start<span className="sm:hidden">&nbsp;exam</span>, {Math.round((n * 75) / 60)} min
                </Link>
              </div>
              {exams.length > 0 && (
                <ul className="divide-y divide-border text-[0.9375rem]">
                  {exams.slice(0, 4).map((e) => (
                    <li key={e.at} className="flex items-baseline gap-4 py-2">
                      <span className="w-16 shrink-0 text-text-2">{date(e.at)}</span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {Number.isInteger(e.score) ? e.score : e.score.toFixed(1)} of {e.total}
                      </span>
                      {e.weak.length > 0 && <span className="min-w-0 flex-1 truncate text-right text-text-2">Weak: {e.weak.join(", ")}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Fold>
          {!!nb.recaps?.length && <Takeaways nb={nb} />}
        </div>

        <div className="lens quiet divide-y divide-border overflow-hidden rounded-[1.5rem]">
          <Flashcards nb={nb} />
          <Quiz nb={nb} />
          {nb.maps.length > 1 && (
            <Fold id="explain" icon="bubble" title="Explain it back" note={`${nb.maps.length} topics`}>
              <ul className="divide-y divide-border">
                {nb.maps.map((m) => (
                  <li key={m.id}>
                    <Link href={`/session?mode=explain&nb=${nb.id}&map=${m.id}`} className="flex min-h-11 items-center gap-4 py-2 hover:underline">
                      <span className="min-w-0 flex-1">{m.title}</span>
                      {m.explain && <span className="shrink-0 text-[0.875rem] tabular-nums text-text-2">{m.explain.score}% covered</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </Fold>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const openFold = (id: string) => {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) el.open = true;
};

/** The first few, and the rest when asked for. */
const FEW = 6;

function ShowAll({ all, onClick, more, fewer = "Show fewer" }: { all: boolean; onClick: () => void; more: string; fewer?: string }) {
  return (
    <button type="button" aria-expanded={all} onClick={onClick} className="h-10 text-[0.9375rem] text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
      {all ? fewer : more}
    </button>
  );
}

/** Every idea and how well it is known, shakiest first, with the mix-ups still open. */
function WeakSpots({ nb }: { nb: Notebook }) {
  const [all, setAll] = useState(false);
  const ideas = ideasOf(nb);
  const c = ideaCounts(nb);
  const myths = nb.myths.filter((m) => m.status === "active");
  if (!ideas.length && !myths.length) return null;
  const shaky = ideas.filter((i) => i.level === "weak");
  // Untested ideas say nothing yet: they wait behind "Show all".
  const first = ideas.filter((i) => i.level === "weak" || i.level === "learning").slice(0, FEW);
  const shown = all ? ideas : first;
  const note = c.weak ? `${c.weak} to relearn` : c.fresh === c.total ? "Not tested yet" : c.known ? `${c.known} of ${c.total} known` : `${c.learning} in progress`;
  return (
    <Fold id="weak" icon="target" title="Weak spots" note={note}>
      {c.fresh === c.total && !all && <p className="text-text-2">Practice a little and each idea gets its own mark here.</p>}
      {shown.length > 0 && (
        <ul className="divide-y divide-border">
          {shown.map((i) => (
            <IdeaRow key={i.label} nbId={nb.id} idea={i} />
          ))}
        </ul>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-5 empty:hidden">
        {shaky.length > 0 && (
          <Link
            href={`/nb/${nb.id}/ask?mode=drill&q=${encodeURIComponent(
              shaky
                .slice(0, 2)
                .map((i) => i.label)
                .join(" and "),
            )}`}
            className="inline-flex h-10 items-center rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium transition-colors hover:bg-surface-3"
          >
            Drill the shakiest
          </Link>
        )}
        {ideas.length > first.length && <ShowAll all={all} onClick={() => setAll((x) => !x)} more={`Show all ${ideas.length} ideas`} />}
      </div>
      {myths.length > 0 && (
        <section className="mt-4">
          <h4 className="font-semibold">Mix-ups to fix</h4>
          <ul className="mt-1 divide-y divide-border">
            {myths.map((m) => (
              <li key={m.id} className="py-3">
                <p className="text-muted line-through">{m.statement}</p>
                <p className="mt-1 font-medium">{m.correction}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Fold>
  );
}

const BARS: Record<Idea["level"], number> = { new: 0, weak: 1, learning: 2, known: 3 };

function IdeaRow({ nbId, idea }: { nbId: string; idea: Idea }) {
  return (
    <li className="flex items-center gap-4">
      <Link href={`/nb/${nbId}/ask?mode=drill&q=${encodeURIComponent(idea.label)}`} title={`Drill ${idea.label}`} className="min-w-0 flex-1 truncate py-2.5 hover:underline">
        {idea.label}
      </Link>
      <span className="shrink-0 text-[0.875rem] text-text-2">{idea.mixedUp ? "Mixed up" : IDEA_LABEL[idea.level]}</span>
      <span aria-hidden className="flex w-12 shrink-0 gap-1">
        {[1, 2, 3].map((k) => (
          <span key={k} className={cn("h-1.5 flex-1 rounded-full", k <= BARS[idea.level] ? "bg-primary" : "bg-[var(--track)]")} />
        ))}
      </span>
    </li>
  );
}

const dayName = (key: string, at: number) => {
  if (at === 0) return "Today";
  if (at === 1) return "Tomorrow";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};

/** Day by day to the exam; without a date, what comes due over the next week. */
function Plan({ nb }: { nb: Notebook }) {
  const [all, setAll] = useState(false);
  const plan = examPlan(nb);
  if (!plan.length) {
    const due = dueByDay(nb, 7);
    if (!due.some((n) => n > 0)) return null;
    const most = Math.max(...due);
    return (
      <ul aria-label="Due this week" className="space-y-1">
        {due.map((n, i) => (
          <li key={i} className="flex items-center gap-4 text-[0.9375rem]">
            <span className="w-28 shrink-0 text-text-2">{dayName(addDays(dayKey(), i), i)}</span>
            <span aria-hidden className="h-2 flex-1">
              {n > 0 && <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (n / most) * 100)}%` }} />}
            </span>
            <span className="w-14 shrink-0 text-right tabular-nums">{n} due</span>
          </li>
        ))}
      </ul>
    );
  }
  const shown = all ? plan : plan.slice(0, 4);
  return (
    <div>
      <ol aria-label="Plan to the exam" className="divide-y divide-border">
        {shown.map((d, i) => (
          <li key={d.date} className="flex gap-3 py-2.5 text-[0.9375rem]">
            <span className={cn("w-[5.5rem] shrink-0", i === 0 ? "font-semibold" : "text-text-2")}>{dayName(d.date, i)}</span>
            <ul className={cn("min-w-0 flex-1 leading-snug", i === 0 ? "space-y-1.5" : "space-y-0.5")}>
              {d.steps.map((s) => (
                <li key={s.text}>
                  {i === 0 ? (
                    <Link href={s.href} className="font-medium underline decoration-border-strong underline-offset-4 hover:decoration-text">
                      {s.text}
                    </Link>
                  ) : (
                    <span className={d.kind === "exam" ? "font-semibold" : undefined}>{s.text}</span>
                  )}
                </li>
              ))}
            </ul>
            {d.due > 0 && <span className="shrink-0 max-sm:hidden text-[0.875rem] tabular-nums text-text-2">{d.due} due</span>}
          </li>
        ))}
      </ol>
      {plan.length > 4 && <ShowAll all={all} onClick={() => setAll((x) => !x)} more={`Show all ${plan.length} days`} fewer="Show fewer days" />}
    </div>
  );
}

/** What was kept from talks and explain-backs, newest first. */
function Takeaways({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const toast = useToast();
  const recaps = [...(nb.recaps ?? [])].reverse();
  const keep = (r: Recap) => {
    updateNotebook(nb.id, (cur) => addStudyCards({ ...cur, recaps: (cur.recaps ?? []).map((x) => (x.at === r.at ? { ...x, kept: true } : x)) }, r.cards));
    toast(r.cards.length === 1 ? "Card added." : `${r.cards.length} cards added.`, "good");
  };
  return (
    <Fold icon="spark" title="Takeaways" note={String(recaps.length)}>
      {/* The fold is the glass: the card inside it needs no sheet of its own. */}
      <ul className="divide-y divide-border [&_article]:rounded-none! [&_article]:bg-transparent! [&_article]:px-0! [&_article]:pb-3! [&_article]:pt-1! [&_article]:shadow-none! [&_article]:after:hidden!">
        {recaps.map((r) => (
          <li key={r.at}>
            <RecapCard recap={r} title={r.from === "explain" ? "From explaining it" : "From a talk"} onKeep={() => keep(r)} />
          </li>
        ))}
      </ul>
    </Fold>
  );
}

/** One line that opens. The browser closes the last one when another opens. */
function Fold({ id, icon, title, note, children }: { id?: string; icon: Icon3DName; title: string; note: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  // "#explain" links land on an open list, not a closed line.
  useEffect(() => {
    const open = () => {
      if (id && window.location.hash === `#${id}` && ref.current) ref.current.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [id]);
  return (
    <details ref={ref} id={id} name="practice" className="group scroll-mt-20 lg:scroll-mt-8">
      <summary className="flex h-13 cursor-pointer list-none items-center gap-3 px-4 transition-colors hover:bg-[var(--bg)] sm:px-5 [&::-webkit-details-marker]:hidden">
        <Icon3D name={icon} className="size-7" />
        <h3 className="flex-1 truncate text-nowrap! text-[1rem]">{title}</h3>
        <span className="shrink-0 text-[0.875rem] tabular-nums text-text-2">{note}</span>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-3 pt-1 sm:px-5">{children}</div>
    </details>
  );
}

/** What's been made from the notes: each one, its answer, and when it comes back. */
function Made({ items }: { items: { id: string; q: string; a: string; when: string }[] }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="mt-2 divide-y divide-border text-[0.9375rem] leading-snug">
        {(all ? items : items.slice(0, FEW)).map((c) => (
          <li key={c.id} className="flex gap-4 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.q}</p>
              <p className="mt-0.5 text-text-2">{c.a}</p>
            </div>
            <span className="shrink-0 text-[0.8125rem] text-muted">{c.when}</span>
          </li>
        ))}
      </ul>
      {items.length > FEW && <ShowAll all={all} onClick={() => setAll((x) => !x)} more={`Show all ${items.length}`} />}
    </>
  );
}

function MakeMore({ busy, label, off, onClick }: { busy?: boolean; label: string; off: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || off}
      className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--track)] px-5 text-[0.9375rem] font-medium transition-colors hover:bg-surface-3 disabled:opacity-60"
    >
      {busy && <Spinner className="size-3.5" />}
      {label}
    </button>
  );
}

function Flashcards({ nb }: { nb: Notebook }) {
  const { updateNotebook, profile } = useLinkly();
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const due = dueCards(nb).length;
  const fresh = newCards(nb).length;
  const cards = nb.flashcards ?? [];
  const busy = making || nb.pending?.includes("cards");

  const make = async () => {
    setMaking(true);
    try {
      const before = cards.length;
      const made = await flashcardsFor(
        studyText(nb),
        nb.title,
        cards.map((c) => c.front),
        learnerFor(nb, profile),
      );
      let added = 0;
      updateNotebook(nb.id, (cur) => {
        const next = addStudyCards(cur, made);
        added = (next.flashcards?.length ?? 0) - before;
        return next;
      });
      toast(added > 0 ? `${added} new ${added === 1 ? "card" : "cards"} from your notes.` : "No new cards: these notes are already covered.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn’t make cards. Try again.", "bad");
    } finally {
      setMaking(false);
    }
  };

  return (
    <Fold icon="cards" title="All flashcards" note={!cards.length ? "None yet" : due ? `${due} of ${cards.length} due` : fresh ? `${fresh} new` : String(cards.length)}>
      <MakeMore
        busy={busy}
        off={studyText(nb).trim().length < 20}
        onClick={() => void make()}
        label={busy ? "Writing cards…" : cards.length ? "More cards from notes" : "Make flashcards from notes"}
      />
      <Made items={cards.map((c) => ({ id: c.id, q: c.front, a: c.back, when: c.card?.due ? dueText(c.card.due) : "new" }))} />
    </Fold>
  );
}

function Quiz({ nb }: { nb: Notebook }) {
  const { updateNotebook, profile } = useLinkly();
  const toast = useToast();
  const [making, setMaking] = useState(false);
  const qs = nb.quiz ?? [];
  const due = dueQuiz(nb).length;
  const fresh = newQuiz(nb).length;
  const busy = making || nb.pending?.includes("quiz");

  const make = async () => {
    setMaking(true);
    try {
      const made = await quizFor(
        studyText(nb),
        nb.title,
        qs.map((q) => q.question),
        learnerFor(nb, profile),
      );
      let added = 0;
      updateNotebook(nb.id, (cur) => {
        const more = quizCards(made, cur.quiz ?? []);
        added = more.length;
        return more.length ? { ...cur, quiz: [...(cur.quiz ?? []), ...more] } : cur;
      });
      toast(added > 0 ? `${added} new ${added === 1 ? "question" : "questions"} from your notes.` : "No new questions: these notes are already covered.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn’t write questions. Try again.", "bad");
    } finally {
      setMaking(false);
    }
  };

  return (
    <Fold icon="bulb" title="All quiz questions" note={!qs.length ? "None yet" : due ? `${due} of ${qs.length} due` : fresh ? `${fresh} new` : String(qs.length)}>
      <MakeMore busy={busy} off={studyText(nb).trim().length < 20} onClick={() => void make()} label={busy ? "Writing questions…" : qs.length ? "More questions from notes" : "Write quiz questions"} />
      <Made items={qs.map((q) => ({ id: q.id, q: q.question, a: q.options[q.answer], when: q.card?.due ? dueText(q.card.due) : "new" }))} />
    </Fold>
  );
}
