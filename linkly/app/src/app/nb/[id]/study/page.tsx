"use client";
import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { ButtonLink, Chip, Section } from "@/components/ui";
import { setExamDate } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { daysUntilExam, examPace, isDue, linkLevel, nextDue, reviewCounts, unseenLinks } from "@/lib/srs";
import { isGhost, type ConceptMap } from "@/lib/types";
import { dayKey } from "@/lib/util";
import { dueText } from "@/components/study/RecallCard";

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** How much of a topic is holding: learned connections out of all of them. */
function hold(map: ConceptMap) {
  const real = map.links.filter((l) => !isGhost(l) && l.card);
  const strong = real.filter((l) => linkLevel(l) === "strong" || linkLevel(l) === "learning").length;
  return { strong, total: map.links.length, due: real.filter((l) => isDue(l.card)).length };
}

export default function StudyPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook, updateNotebook, profile, ready } = useLinkly();
  const nb = getNotebook(id);
  const [n, setN] = useState(10);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const counts = reviewCounts([nb], profile);
  const waiting = counts.due + counts.freshToday;
  const next = nextDue([nb]);
  const days = daysUntilExam(nb);
  const upcoming = days !== null && days >= 0;
  const unseen = unseenLinks(nb).length;
  const myths = nb.myths.filter((m) => m.status === "active");
  const exams = [...(nb.exams ?? [])].reverse();

  return (
    <AppShell>
      <NotebookHeader nb={nb} />
      <div className="prose-page space-y-12">
        <Section label="1 · Review" aside={waiting ? `${counts.due} due · ${counts.freshToday} new` : next ? `next ${dueText(next.toISOString())}` : undefined}>
          <p className="mt-3 text-text-2">
            Short questions answered from memory, one at a time. What you get right comes back later; what you miss comes back sooner. A few minutes a day is the whole method.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <ButtonLink href={`/session?nb=${nb.id}`} variant={waiting ? "primary" : "secondary"}>
              {waiting ? `Review ${waiting} ${waiting === 1 ? "question" : "questions"}` : "Nothing due"}
            </ButtonLink>
            {!waiting && counts.fresh > 0 && (
              <Link href={`/session?nb=${nb.id}&more=1`} className="link ui text-[0.8125rem] text-text-2">
                Learn 5 new anyway
              </Link>
            )}
          </div>
          {nb.maps.some((m) => m.links.length) && (
            <table className="ui mt-5 w-full text-left text-[0.8125rem]">
              <tbody className="divide-y divide-border border-y border-border">
                {nb.maps.map((m) => {
                  const h = hold(m);
                  if (!h.total) return null;
                  return (
                    <tr key={m.id}>
                      <th scope="row" className="py-2 pr-4 font-normal">
                        <Link href={`/session?nb=${nb.id}&map=${m.id}`} className="hover:underline">
                          {m.title}
                        </Link>
                      </th>
                      <td className="w-24 py-2 pr-4">
                        <span className="block h-[3px] bg-surface-3" role="img" aria-label={`${h.strong} of ${h.total} learned`}>
                          <span className="block h-full bg-ink" style={{ width: `${(h.strong / h.total) * 100}%` }} />
                        </span>
                      </td>
                      <td className="w-36 whitespace-nowrap py-2 text-right tabular-nums text-text-2">
                        {h.strong}/{h.total} learned{h.due ? ` · ${h.due} due` : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Section>

        <Section label="2 · Explain it back">
          <p className="mt-3 text-text-2">Pick a topic and teach it from memory, typed or spoken. You get back a list of exactly what you left out or got wrong.</p>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {nb.maps.map((m) => (
              <li key={m.id}>
                <Link href={`/session?mode=explain&nb=${nb.id}&map=${m.id}`} className="group flex items-baseline gap-4 py-2.5">
                  <span className="min-w-0 flex-1 group-hover:underline">{m.title}</span>
                  <span className="ui whitespace-nowrap text-[0.8125rem] tabular-nums text-text-2">
                    {m.explain ? `${m.explain.score}% · ${m.explain.missing.length + m.explain.incorrect.length} gaps · ${date(m.explain.at)}` : "not tried"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section label="3 · Practice exam" aside={upcoming ? (days === 0 ? "exam today" : `exam in ${days} ${days === 1 ? "day" : "days"}`) : undefined}>
          <p className="mt-3 text-text-2">A timed paper written from your notes: multiple choice and written answers, marked at the end with the topics that cost you marks.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="ui mr-1 text-[0.8125rem] text-text-2">Questions</span>
            {[5, 10, 15].map((k) => (
              <Chip key={k} active={n === k} onClick={() => setN(k)}>
                {k}
              </Chip>
            ))}
            <ButtonLink href={`/session?mode=exam&nb=${nb.id}&n=${n}`} className="ml-2">
              Start · about {Math.round((n * 75) / 60)} min
            </ButtonLink>
          </div>
          {exams.length > 0 && (
            <ul className="ui mt-5 divide-y divide-border border-y border-border text-[0.8125rem]">
              {exams.slice(0, 5).map((e) => (
                <li key={e.at} className="flex items-baseline gap-4 py-2">
                  <span className="w-16 text-text-2">{date(e.at)}</span>
                  <span className="w-24 tabular-nums font-medium">
                    {Number.isInteger(e.score) ? e.score : e.score.toFixed(1)}/{e.total} · {Math.round((e.score / e.total) * 100)}%
                  </span>
                  <span className="min-w-0 flex-1 truncate text-text-2">{e.weak.length ? `Weak: ${e.weak.join(", ")}` : "No weak topics"}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="ui mt-5 flex flex-wrap items-center gap-3 text-[0.8125rem]">
            <label htmlFor="exam-date" className="text-text-2">
              Real exam date
            </label>
            <input
              id="exam-date"
              type="date"
              min={dayKey()}
              value={nb.examDate ?? ""}
              onChange={(e) => updateNotebook(nb.id, (cur) => setExamDate(cur, e.target.value || undefined))}
              className="h-9 rounded-[3px] border border-border-strong bg-transparent px-2 text-text focus:border-ink"
            />
            {nb.examDate && (
              <button type="button" className="link text-text-2 hover:text-text" onClick={() => updateNotebook(nb.id, (cur) => setExamDate(cur, undefined))}>
                Clear
              </button>
            )}
            <span className="text-text-2">
              {!nb.examDate ? "Set it and reviews are paced to finish in time." : !upcoming ? "This date has passed." : unseen ? `${unseen} still to learn: about ${examPace(nb)} a day.` : "Everything has been seen once."}
            </span>
          </div>
        </Section>

        {myths.length > 0 && (
          <Section label="Misconceptions" aside={`${myths.length} open`}>
            <p className="mt-3 text-text-2">Mistakes you&apos;ve made more than once. They come up in Review until you can say why each is wrong, twice.</p>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {myths.map((m) => (
                <li key={m.id} className="py-3">
                  <p className="line-through decoration-1">{m.statement}</p>
                  <p className="mt-1 text-text-2">{m.correction}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </AppShell>
  );
}
