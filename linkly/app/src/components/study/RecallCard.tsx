"use client";
// One recall question: answer from memory, get marked, see the answer. One attempt, then spacing takes over.
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn, TaskOut } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, applyMythReview, conceptById, recordAsked, relatedStatements, removeLink } from "@/lib/notebook";
import { questionDepth, ratingFromAttempt } from "@/lib/srs";
import { isGhost, linkVerb, whyQuestion, type QuestionDepth, type Rating } from "@/lib/types";
import { recordStudy } from "@/lib/util";
import { Button, Label, Spinner } from "../ui";
import { AnswerField } from "./AnswerField";

export interface TutorResult {
  rating: Rating;
  starsLit: number;
  correct: boolean;
  /** What was asked about, for the list of things to revisit. */
  topic?: string;
  /** The student threw this connection out. */
  removed?: boolean;
}

type Verdict = TaskOut<"grade">["verdict"];
const VERDICT: Record<Verdict, string> = { correct: "Correct", partial: "Partly right", incorrect: "Not yet", low_effort: "Not yet" };
const DEPTH: Record<QuestionDepth, string> = { explain: "Explain", apply: "Apply", transfer: "What if" };

export function dueText(iso?: string) {
  if (!iso) return "";
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return "later today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

interface Marked {
  verdict: Verdict;
  feedback: string;
  answer: string;
  sources: string[];
  outsideNotes: boolean;
  result: TutorResult;
}

function Shell({
  kicker,
  cue,
  question,
  busy,
  marked,
  hint,
  onHint,
  onCheck,
  onDontKnow,
  onRemove,
  onSkip,
  onContinue,
  nextDue,
  myAnswer,
}: {
  kicker: string;
  cue?: React.ReactNode;
  question: string;
  busy: boolean;
  marked: Marked | null;
  hint: string | null;
  onHint?: () => void;
  onCheck: (answer: string) => void;
  onDontKnow: () => void;
  onRemove?: () => void;
  onSkip?: () => void;
  onContinue?: () => void;
  nextDue?: string;
  myAnswer: string;
}) {
  const [text, setText] = useState("");
  const contRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (marked) contRef.current?.focus();
  }, [marked]);
  const submit = () => {
    if (text.trim() && !busy) onCheck(text.trim());
  };
  return (
    <article className="flex h-full flex-col gap-5 p-1">
      <header className="space-y-3">
        <Label>{kicker}</Label>
        {cue}
        <h2 className="text-[1.375rem] leading-snug sm:text-2xl" aria-live="polite">
          {question || <span className="text-muted">Writing a question</span>}
        </h2>
      </header>

      {!marked ? (
        <>
          <AnswerField value={text} onChange={setText} onSubmit={submit} autoFocus disabled={busy || !question} placeholder="Answer from memory. Type or dictate." />
          {hint && (
            <p className="border-l-[2px] border-ink pl-3 text-[0.9375rem] leading-snug text-text-2">
              <span className="label mr-2">Hint</span>
              {hint}
            </p>
          )}
          <div className="ui flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.8125rem]">
            <Button onClick={submit} disabled={busy || !text.trim() || !question}>
              {busy ? <Spinner /> : null} Check
            </Button>
            <button type="button" onClick={onDontKnow} disabled={busy || !question} className="link text-text-2 hover:text-text disabled:opacity-40">
              I don&apos;t know
            </button>
            {onHint && !hint && (
              <button type="button" onClick={onHint} disabled={busy} className="link text-text-2 hover:text-text disabled:opacity-40">
                Hint
              </button>
            )}
            {onSkip && (
              <button type="button" onClick={onSkip} disabled={busy} className="link text-text-2 hover:text-text disabled:opacity-40">
                Skip
              </button>
            )}
            {onRemove && (
              <button type="button" onClick={onRemove} disabled={busy} className="link ml-auto text-muted hover:text-text disabled:opacity-40" title="Remove this connection from the notebook">
                This is wrong, remove it
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="animate-pop space-y-5" data-verdict={marked.verdict}>
          {myAnswer && (
            <div>
              <Label>You said</Label>
              <p className="mt-1 whitespace-pre-wrap text-text-2">{myAnswer}</p>
            </div>
          )}
          <div className="border-t border-ink pt-4">
            <div className="flex items-baseline gap-3">
              <span className={marked.verdict === "correct" ? "ui bg-ink px-2 py-0.5 text-[0.8125rem] font-medium text-on-primary" : "ui border border-dashed border-ink px-2 py-0.5 text-[0.8125rem] font-medium"}>
                {marked.result.removed ? "Removed" : VERDICT[marked.verdict]}
              </span>
              <p className="min-w-0 flex-1">{marked.feedback}</p>
            </div>
            {marked.answer && (
              <div className="mt-4">
                <Label>{marked.verdict === "correct" ? "From your notes" : "The answer"}</Label>
                <p className="mt-1 whitespace-pre-wrap text-[1.0625rem] leading-relaxed">{marked.answer}</p>
              </div>
            )}
            {marked.sources.length > 0 && marked.verdict !== "correct" && (
              <ul className="mt-3 space-y-1 text-[0.875rem] italic text-text-2">
                {marked.sources.map((s, i) => (
                  <li key={i}>“{s}”</li>
                ))}
              </ul>
            )}
            {marked.outsideNotes && <p className="ui mt-3 text-[0.75rem] text-muted">Part of this goes beyond your notes. Check it against your course material.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {onContinue && (
              <Button ref={contRef} onClick={onContinue}>
                Continue <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
              </Button>
            )}
            {nextDue && !marked.result.removed && <span className="ui text-[0.8125rem] text-text-2">Comes back {nextDue}.</span>}
          </div>
        </div>
      )}
    </article>
  );
}

/** Recall one connection between two ideas. */
export function RecallCard({
  nbId,
  mapId,
  linkId,
  onFinished,
  onSkip,
  exam = false,
}: {
  nbId: string;
  mapId: string;
  linkId: string;
  onFinished?: (r: TutorResult) => void;
  onSkip?: () => void;
  /** Ask at "apply" depth even for well-known links. */
  exam?: boolean;
}) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const link = map?.links.find((l) => l.id === linkId);
  const src = map && link ? conceptById(map, link.source) : undefined;
  const tgt = map && link ? conceptById(map, link.target) : undefined;

  // Fixed for the whole card, even after the review changes the link.
  const [fresh] = useState(() => (link ? isGhost(link) || !link.card : false));
  const [depth] = useState<QuestionDepth>(() => (link ? (exam && link.card ? "apply" : questionDepth(link)) : "explain"));
  const [frozen] = useState(() => ({ a: src?.label ?? "", b: tgt?.label ?? "", verb: link ? linkVerb(link.type) : "", topic: map?.title ?? "" }));
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [mine, setMine] = useState("");
  const started = useRef(false);

  const notes = nb && src && tgt ? notesContext(nb.notes, [src.label, tgt.label]) : "";
  const linkCtx = (): TaskIn<"grade">["link"] =>
    src && tgt && link ? { source: { label: src.label, description: src.description }, target: { label: tgt.label, description: tgt.description }, type: link.type, explanation: link.explanation } : undefined;

  useEffect(() => {
    if (started.current || !src || !tgt || !link || !map) return;
    started.current = true;
    callAi("question", { link: linkCtx()!, notes, depth, previous: (link.asked ?? []).slice(-8), related: relatedStatements(map, link.id) })
      .then((r) => r.question)
      .catch(() => whyQuestion(src.label, link.type, tgt.label))
      .then((q) => {
        setQuestion(q);
        updateNotebook(nbId, (cur) => recordAsked(cur, mapId, linkId, q));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, tgt, link]);

  if (!marked && (!nb || !map || !link || !src || !tgt)) return <p className="text-text-2">This connection no longer exists.</p>;

  const finish = (verdict: Verdict, excellent: boolean): TutorResult => {
    const correct = verdict === "correct";
    const rating = ratingFromAttempt({ hintsUsed: verdict === "partial" ? 2 : hint ? 1 : 0, revealed: !correct && verdict !== "partial", excellent });
    let starsLit = 0;
    updateNotebook(nbId, (cur) => {
      const r = applyLinkReview(cur, mapId, linkId, { rating, hintsUsed: hint ? 1 : 0, revealed: !correct });
      starsLit = r.starsLit;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: correct ? 1 : 0, starsLit }));
    return { rating, starsLit, correct, topic: `${frozen.a} ${frozen.verb} ${frozen.b}` };
  };

  const fallbackAnswer = () => link?.explanation || [src?.description, tgt?.description].filter(Boolean).join(" ") || `${frozen.a} ${frozen.verb} ${frozen.b}.`;

  const check = async (answer: string, gaveUp = false) => {
    if (!nb) return;
    setMine(gaveUp ? "" : answer);
    setBusy(true);
    try {
      const out = await callAi("grade", {
        mode: "link",
        link: linkCtx(),
        question,
        answer,
        attempt: 3,
        mustReveal: true,
        depth,
        notes,
        recentWrong: nb.wrongAnswers.slice(-6).map((w) => ({ question: w.question, answer: w.answer })),
      });
      const verdict: Verdict = gaveUp || out.verdict === "low_effort" ? "incorrect" : out.verdict;
      if (verdict !== "correct" && !gaveUp) {
        updateNotebook(nbId, (cur) => addWrongAnswer(cur, linkId, question, answer));
        if (out.misconception && src && tgt) updateNotebook(nbId, (cur) => addMyth(cur, out.misconception!, [src.id, tgt.id], mapId)?.nb ?? cur);
      }
      const answerText = out.reveal ? `${out.reveal.answer} ${out.reveal.explanation}`.trim() : verdict === "correct" ? (out.sources[0] ? `“${out.sources[0]}”` : "") : fallbackAnswer();
      setMarked({ verdict, feedback: gaveUp ? "No problem. Read the answer, then you'll see this one again soon." : out.feedback, answer: answerText, sources: out.sources, outsideNotes: out.outsideNotes, result: finish(verdict, out.excellent) });
    } catch {
      // No tutor available: show the answer and let the student judge.
      setMarked({ verdict: "incorrect", feedback: "Couldn't mark this one. Compare your answer with the notes.", answer: fallbackAnswer(), sources: [], outsideNotes: false, result: finish("incorrect", false) });
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    updateNotebook(nbId, (cur) => removeLink(cur, mapId, linkId));
    setMarked({ verdict: "correct", feedback: "Taken out of this notebook. It won't be asked again.", answer: "", sources: [], outsideNotes: false, result: { rating: 3, starsLit: 0, correct: true, removed: true } });
  };

  const updated = getNotebook(nbId)?.maps.find((m) => m.id === mapId)?.links.find((l) => l.id === linkId);

  return (
    <Shell
      kicker={`${frozen.topic} · ${fresh ? "New" : DEPTH[depth]}`}
      cue={
        <div className="ui flex flex-wrap items-center gap-2 text-[0.8125rem]">
          <span className="border border-ink px-2 py-0.5 font-medium">{frozen.a}</span>
          <span className="italic text-text-2">{frozen.verb}</span>
          <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden />
          <span className="border border-ink px-2 py-0.5 font-medium">{frozen.b}</span>
        </div>
      }
      question={question}
      busy={busy}
      marked={marked}
      hint={hint}
      onHint={() => setHint([src?.description, tgt?.description].filter(Boolean).join(" ") || `Think about what your notes say about ${frozen.a} and ${frozen.b}.`)}
      onCheck={(a) => void check(a)}
      onDontKnow={() => void check("(I don't know)", true)}
      onRemove={fresh ? remove : undefined}
      onSkip={onSkip}
      onContinue={onFinished && marked ? () => onFinished(marked.result) : undefined}
      nextDue={dueText(updated?.card?.due)}
      myAnswer={mine}
    />
  );
}

/** Recall why a recorded misconception is wrong. Two correct answers on different days retire it. */
export function MisconceptionCard({ nbId, mythId, onFinished, onSkip }: { nbId: string; mythId: string; onFinished?: (r: TutorResult) => void; onSkip?: () => void }) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const nb = getNotebook(nbId);
  const myth = nb?.myths.find((m) => m.id === mythId);
  const [frozen] = useState(() => ({ title: myth?.title ?? "", statement: myth?.statement ?? "", correction: myth?.correction ?? "" }));
  const question = `“${frozen.statement}” What is wrong with that idea?`;
  const [busy, setBusy] = useState(false);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [mine, setMine] = useState("");

  if (!marked && (!nb || !myth)) return <p className="text-text-2">This card no longer exists.</p>;

  const finish = (correct: boolean): TutorResult => {
    let busted = false;
    updateNotebook(nbId, (cur) => {
      const r = applyMythReview(cur, mythId, correct);
      busted = r.busted;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: correct ? 1 : 0, mythsBusted: busted ? 1 : 0 }));
    return { rating: correct ? 3 : 1, starsLit: 0, correct, topic: frozen.title };
  };

  const check = async (answer: string, gaveUp = false) => {
    if (!nb) return;
    setMine(gaveUp ? "" : answer);
    setBusy(true);
    try {
      const out = await callAi("grade", { mode: "myth", myth: { statement: frozen.statement, correction: frozen.correction }, question, answer, attempt: 3, mustReveal: true, notes: notesContext(nb.notes, [frozen.title]), recentWrong: [] });
      const verdict: Verdict = gaveUp || out.verdict === "low_effort" ? "incorrect" : out.verdict;
      setMarked({ verdict, feedback: gaveUp ? "Read the correction below. This one comes back soon." : out.feedback, answer: frozen.correction, sources: out.sources, outsideNotes: out.outsideNotes, result: finish(verdict === "correct") });
    } catch {
      setMarked({ verdict: "incorrect", feedback: "Couldn't mark this one. Compare your answer with the correction.", answer: frozen.correction, sources: [], outsideNotes: false, result: finish(false) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell
      kicker="Misconception · something you got wrong before"
      question={question}
      busy={busy}
      marked={marked}
      hint={null}
      onCheck={(a) => void check(a)}
      onDontKnow={() => void check("(I don't know)", true)}
      onSkip={onSkip}
      onContinue={onFinished && marked ? () => onFinished(marked.result) : undefined}
      myAnswer={mine}
    />
  );
}
