"use client";
// Written recall card: answer from memory, get marked by AI, see source evidence & FSRS next interval.
import { noteStudy } from "@/lib/methods";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Minus, X } from "lucide-react";
import { Clock, Lightbulb } from "@/components/Icon3D";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn, TaskOut } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, applyMythReview, conceptById, recordAsked, relatedStatements, removeLink, studyText } from "@/lib/notebook";
import { learnerFor } from "@/lib/learner";
import { questionDepth, ratingFromAttempt } from "@/lib/srs";
import { isGhost, linkVerb, whyQuestion, type QuestionDepth, type Rating } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { IdeaIcon } from "../learn/icons";
import { Label, Spinner } from "../ui";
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
    <article className="flex flex-col gap-4">
      <header className="card-hue animate-rise space-y-4 p-6" data-hue={5}>
        <div className="flex items-center justify-between gap-2">
          <Label className="mono text-[0.75rem] font-medium uppercase tracking-wider">{kicker}</Label>
          {!marked && (
            <span aria-hidden="true" className="hidden items-center gap-1 text-[0.75rem] text-muted sm:inline-flex">
              <kbd className="kbd">↵</kbd> check
            </span>
          )}
        </div>
        {cue}
        <h2 className="text-[1.4375rem] font-semibold leading-snug tracking-tight sm:text-[1.625rem]" aria-live="polite">
          {question || <span className="animate-blink text-muted">Writing a question…</span>}
        </h2>
      </header>

      {!marked ? (
        <>
          <AnswerField value={text} onChange={setText} onSubmit={submit} autoFocus disabled={busy || !question} placeholder="Answer from memory…" rows={3} />
          {hint && (
            <p className="flex gap-2.5 rounded-xl border border-[#f59e0b]/25 bg-[#f59e0b]/10 p-3.5 text-[0.875rem] leading-relaxed text-text">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-warn" strokeWidth={1.85} aria-hidden="true" />
              <span>{hint}</span>
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || !text.trim() || !question}
            className="btn-accent ui flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.9375rem] font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
          >
            {busy ? <Spinner /> : null} Check
          </button>
          <div className="ui flex flex-wrap justify-center gap-2 text-[0.8125rem]">
            <button type="button" onClick={onDontKnow} disabled={busy || !question} className={pill}>
              I don&apos;t know
            </button>
            {onHint && !hint && (
              <button type="button" onClick={onHint} disabled={busy} className={pill}>
                Hint
              </button>
            )}
            {onSkip && (
              <button type="button" onClick={onSkip} disabled={busy} className={pill}>
                Skip
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                disabled={busy}
                className={cn(pill, "border-dashed text-muted hover:border-[#f43f5e]/40 hover:text-miss-text")}
                title="Remove this connection from the notebook"
              >
                Wrong, remove it
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="animate-pop space-y-4" data-verdict={marked.verdict}>
          {myAnswer && (
            <div className="flex justify-end">
              <p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-br-md border border-border bg-surface-2 px-4 py-3 text-[0.9375rem] text-text">
                {myAnswer}
              </p>
            </div>
          )}

          <div
            className={cn(
              "rounded-2xl border p-5",
              marked.verdict === "correct"
                ? "border-[#10b981]/35 bg-[#10b981]/10"
                : marked.verdict === "partial"
                  ? "border-[#f59e0b]/35 bg-[#f59e0b]/10"
                  : "border-[#f43f5e]/35 bg-[#f43f5e]/10",
            )}
          >
            <div className="ui flex flex-wrap items-center justify-between gap-2">
              <div
                className={cn(
                  "flex items-center gap-2.5 text-[1.125rem] font-semibold",
                  marked.verdict === "correct"
                    ? "text-duo-text"
                    : marked.verdict === "partial"
                      ? "text-warn"
                      : "text-miss-text",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "animate-check flex size-7 items-center justify-center rounded-lg text-white",
                    marked.verdict === "correct"
                      ? "bg-[#10b981]"
                      : marked.verdict === "partial"
                        ? "bg-[#f59e0b]"
                        : "bg-[#f43f5e]",
                  )}
                >
                  {marked.verdict === "correct" ? (
                    <Check className="size-4" strokeWidth={2.75} />
                  ) : marked.verdict === "partial" ? (
                    <Minus className="size-4" strokeWidth={2.5} />
                  ) : (
                    <X className="size-4" strokeWidth={2.75} />
                  )}
                </span>
                {marked.result.removed ? "Removed" : VERDICT[marked.verdict]}
              </div>
              {nextDue && !marked.result.removed && (
                <span className="mono inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-[0.75rem] font-medium text-text-2">
                  <Clock className="size-3" aria-hidden="true" />
                  Comes back {nextDue}
                </span>
              )}
            </div>
            <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-text">{marked.feedback}</p>
          </div>

          {marked.answer && (
            <div className="sheet p-5">
              <Label>{marked.verdict === "correct" ? "From your notes" : "The answer"}</Label>
              <p className="read mt-1.5 whitespace-pre-wrap text-[1.03125rem] text-text">{marked.answer}</p>
              {marked.sources.length > 0 && marked.verdict !== "correct" && (
                <ul className="read mt-3.5 space-y-1.5 border-t border-border pt-3 text-[0.875rem] italic text-text-2">
                  {marked.sources.map((s, i) => (
                    <li key={i} className="border-l-2 border-accent/50 pl-3">
                      &ldquo;{s}&rdquo;
                    </li>
                  ))}
                </ul>
              )}
              {marked.outsideNotes && <p className="ui mt-3 text-[0.75rem] text-muted">Partly beyond your notes: double-check.</p>}
            </div>
          )}

          {onContinue && (
            <button
              ref={contRef}
              type="button"
              onClick={onContinue}
              className="btn-accent ui flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.9375rem] font-semibold transition-all active:scale-[0.98]"
            >
              Continue <ArrowRight className="size-4" strokeWidth={2.25} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </article>
  );
}

const pill =
  "h-9 rounded-lg border border-border bg-surface px-3.5 font-medium text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text active:scale-[0.98] disabled:opacity-40";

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
  const { getNotebook, updateNotebook, updateProfile, profile } = useLinkly();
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

  const notes = nb && src && tgt ? notesContext(studyText(nb), [src.label, tgt.label]) : "";
  const linkCtx = (): TaskIn<"grade">["link"] =>
    src && tgt && link ? { source: { label: src.label, description: src.description }, target: { label: tgt.label, description: tgt.description }, type: link.type, explanation: link.explanation } : undefined;

  useEffect(() => {
    if (started.current || !src || !tgt || !link || !map) return;
    started.current = true;
    callAi("question", { link: linkCtx()!, notes, depth, previous: (link.asked ?? []).slice(-8), related: relatedStatements(map, link.id), ...(nb ? learnerFor(nb, profile) : {}) })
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
    updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: correct ? 1 : 0, starsLit }), "recall", [{ id: linkId, right: correct }]));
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
        <div className="ui flex flex-wrap items-center gap-2 text-[0.8125rem] font-medium">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-2/80 px-3 text-text">
            <IdeaIcon item={{ label: frozen.a }} className="size-3.5 text-accent" />
            {frozen.a}
          </span>
          <ArrowRight className="size-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
          <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-2/80 px-3 text-text">
            <IdeaIcon item={{ label: frozen.b }} className="size-3.5 text-accent" />
            {frozen.b}
          </span>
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
    updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: correct ? 1 : 0, mythsBusted: busted ? 1 : 0 }), "recall", [{ id: mythId, right: correct }]));
    return { rating: correct ? 3 : 1, starsLit: 0, correct, topic: frozen.title };
  };

  const check = async (answer: string, gaveUp = false) => {
    if (!nb) return;
    setMine(gaveUp ? "" : answer);
    setBusy(true);
    try {
      const out = await callAi("grade", { mode: "myth", myth: { statement: frozen.statement, correction: frozen.correction }, question, answer, attempt: 3, mustReveal: true, notes: notesContext(studyText(nb), [frozen.title]), recentWrong: [] });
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
      kicker="Misconception"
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
