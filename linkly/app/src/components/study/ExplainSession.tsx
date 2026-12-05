"use client";
// Explain it back: teach a topic from memory, then see exactly what was covered and what was left out.
import { noteStudy } from "@/lib/methods";
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import { linkStatement } from "@/lib/lesson";
import { explainRecap, addRecap } from "@/lib/learner";
import { addStudyCards, updateMap, studyText } from "@/lib/notebook";
import type { ExplainResult } from "@/lib/types";
import { recordStudy } from "@/lib/util";
import { DiagramView } from "../learn/DiagramView";
import { topicDiagram } from "@/lib/diagram";
import Link from "next/link";
import { CheckCircle, XCircle } from "@phosphor-icons/react";
import { useToast } from "../Toast";
import { Art3D, hueFor } from "../Art3D";
import { artFor } from "../NotebookArt";
import { Finish, pill, quietPill, Stage, textButton } from "../practice/Stage";
import { Ring, Spinner } from "../ui";
import { AnswerField } from "./AnswerField";
import { SessionBar } from "./SessionBar";

export function ExplainSession({ nbId, mapId }: { nbId: string; mapId: string }) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExplainResult | null>(null);
  const [showDiagram, setShowDiagram] = useState(false);
  const [round, setRound] = useState(1);
  const [kept, setKept] = useState(false);
  const toast = useToast();

  if (!nb || !map) {
    return (
      <Stage disc={false}>
        <SessionBar back="/home" title="" />
        <Finish
          icon="folder"
          title="Topic not found"
          line="It may have been deleted."
          actions={
            <Link href="/home" className={pill}>
              Back to the library
            </Link>
          }
        />
      </Stage>
    );
  }

  const submit = async () => {
    if (text.trim().length < 20) return setError("Write or say a few sentences first: enough to teach someone who has never seen this.");
    setBusy(true);
    setError(null);
    try {
      const out = await callAi("explain", {
        notes: notesContext(
          studyText(nb),
          map.concepts.map((c) => c.label),
        ),
        topic: map.title,
        concepts: map.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })),
        links: map.links.slice(0, 24).map((l) => linkStatement(map, l)),
        explanation: text.trim(),
      });
      const r: ExplainResult = { ...out, score: Math.round(out.score), at: new Date().toISOString(), text: text.trim() };
      updateNotebook(nbId, (cur) =>
        addRecap(
          updateMap(cur, mapId, (m) => ({ ...m, explain: r })),
          explainRecap(r, map.title),
        ),
      );
      setKept(false);
      updateProfile((p) =>
        noteStudy(
          recordStudy(p, { reviews: 1, correct: r.score >= 70 ? 1 : 0 }),
          "explain",
          map.links.map((l) => ({ id: l.id })),
        ),
      );
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const gaps = result.missing.length + result.incorrect.length;
    return (
      <Stage disc={false}>
        <SessionBar back={`/nb/${nbId}/study`} title={map.title} />
        <div className="relative my-auto py-4">
          <span aria-hidden className="disc -right-10 -top-4 -z-10 size-40 sm:-right-20 sm:size-64" style={{ background: `var(--pop-${hueFor(nb)})` }} />
          <div className="frost animate-pop-in rounded-[2rem] px-5 py-6 sm:px-8 sm:py-7">
            <header className="flex items-center gap-5 sm:gap-7">
              <Ring value={result.score / 100} size={104} stroke={8} track="var(--track)" color="var(--orange)" label={`Coverage ${result.score}%`}>
                <span className="serif text-[1.75rem] leading-none">{result.score}%</span>
                <span className="ui mt-0.5 text-[0.8125rem] text-text-2">Coverage</span>
              </Ring>
              <div className="min-w-0 flex-1">
                <h1 className="text-[1.75rem] sm:text-[2.25rem]">{gaps === 0 ? "Nothing missing" : `${gaps} ${gaps === 1 ? "gap" : "gaps"} to close`}</h1>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">{result.feedback}</p>
              </div>
            </header>

            <div className="mt-5 divide-y divide-border border-t border-border [&>section]:py-4">
              {result.incorrect.length > 0 && (
                <section>
                  <h2 className="text-[1rem]">Not quite right</h2>
                  <ul className="mt-2 space-y-2.5">
                    {result.incorrect.map((x, i) => (
                      <li key={i} className="flex gap-3 text-[0.9375rem] leading-snug">
                        <XCircle weight="fill" aria-hidden className="size-5 shrink-0 text-miss-text" />
                        <span className="min-w-0">
                          {x.fix} <span className="text-text-2">You said: {x.said}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {result.missing.length > 0 && (
                <section>
                  <h2 className="text-[1rem]">You left out</h2>
                  <ul className={result.missing.length > 3 ? "mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2" : "mt-2 space-y-2.5"}>
                    {result.missing.map((x, i) => (
                      <li key={i} className="min-w-0 text-[0.9375rem] leading-snug">
                        <span className="font-medium">{x.idea}</span>
                        <span className="mt-0.5 line-clamp-3 text-[0.875rem] text-text-2" title={x.fix}>
                          {x.fix}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {result.covered.length > 0 && (
                <section>
                  <h2 className="text-[1rem]">You explained</h2>
                  <ul className="ui mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.9375rem] text-duo-text">
                    {result.covered.map((c) => (
                      <li key={c} className="inline-flex items-center gap-1.5">
                        <CheckCircle weight="fill" aria-hidden className="size-5 shrink-0" /> {c}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {result.followUp && (
                <section>
                  <h2 className="text-[1rem]">Try this next</h2>
                  <p className="mt-1 text-[0.9375rem] leading-relaxed text-text-2">{result.followUp}</p>
                </section>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
          {gaps > 0 && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setText("");
                setRound((r) => r + 1);
              }}
              className={pill}
            >
              Explain it again
            </button>
          )}
          {gaps > 0 && (
            <button
              type="button"
              disabled={kept}
              onClick={() => {
                const { cards } = explainRecap(result, map.title);
                updateNotebook(nbId, (cur) => addStudyCards({ ...cur, recaps: (cur.recaps ?? []).map((x) => (x.at === result.at ? { ...x, kept: true } : x)) }, cards));
                setKept(true);
                toast(cards.length === 1 ? "Card added." : `${cards.length} cards added.`, "good");
              }}
              className={quietPill}
            >
              {kept ? "Gaps are in your flashcards" : "Keep the gaps as cards"}
            </button>
          )}
          <div className="flex items-center justify-center sm:ml-auto">
            <Link
              href={result.missing[0] ? `/nb/${nbId}/ask?q=${encodeURIComponent(`Explain ${result.missing[0].idea} to me`)}` : `/nb/${nbId}/ask?mode=drill&q=${encodeURIComponent(map.title)}`}
              className={textButton}
            >
              Talk it through
            </Link>
            <Link href={`/nb/${nbId}/study`} className={gaps > 0 ? textButton : pill}>
              Done
            </Link>
          </div>
        </div>
      </Stage>
    );
  }

  return (
    <Stage hue={hueFor(nb)}>
      <SessionBar back={`/nb/${nbId}/study`} title={round > 1 ? `Explain it back, attempt ${round}` : "Explain it back"} />
      <div className="animate-rise my-auto py-4 low:py-1">
        <div className="flex items-center gap-4">
          <Art3D name={artFor(nb)} eager className="size-12 shrink-0 sm:size-14 low:size-11" />
          <div className="min-w-0">
            <h1 className="text-[2rem] sm:text-[2.5rem] low:text-[1.75rem]">{map.title}</h1>
            <p className="mt-1.5 text-[0.9375rem] text-text-2">Say what each idea is and how they connect, without looking.</p>
          </div>
        </div>
        <AnswerField value={text} onChange={setText} rows={6} autoFocus disabled={busy} label="Your explanation" placeholder="Start anywhere, as if to someone new to it" className="mt-6 low:mt-4" />
        {error && (
          <p role="alert" className="ui mt-3 px-1 text-[0.9375rem] text-miss-text">
            {error}
          </p>
        )}
        {showDiagram && (
          <div className="lens quiet mt-4 rounded-[1.75rem] p-3">
            <DiagramView diagram={topicDiagram(map)} compact titled={false} />
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-row-reverse flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2">
        <button type="button" onClick={() => void submit()} disabled={busy || !text.trim()} className={`${pill} max-sm:w-full`}>
          {busy ? <Spinner /> : null} Find my gaps
        </button>
        <button type="button" className={`${textButton} max-sm:w-full sm:-ml-3.5`} onClick={() => setShowDiagram((v) => !v)} aria-expanded={showDiagram}>
          {showDiagram ? "Hide diagram" : "Peek at diagram"}
        </button>
      </div>
    </Stage>
  );
}
