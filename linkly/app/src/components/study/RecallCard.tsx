"use client";
// One recall question: answer from memory, get marked, see the answer. One attempt, then spacing takes over.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Lightbulb, Minus, X } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn, TaskOut } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, applyMythReview, conceptById, recordAsked, relatedStatements, removeLink } from "@/lib/notebook";
import { questionDepth, ratingFromAttempt } from "@/lib/srs";
import { isGhost, linkVerb, whyQuestion, type QuestionDepth, type Rating } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { IdeaIcon } from "../learn/icons";
import { Burst, Button, Label, Spinner, Stamp } from "../ui";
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
    <article className="flex flex-col gap-5">
      <header className="sheet ruled margin-rule animate-rise space-y-3 overflow-hidden py-5 pl-11 pr-5">
        <Label className="!text-spot-text">{kicker}</Label>
        {cue}
        <h2 className="text-2xl leading-snug sm:text-[1.75rem]" aria-live="polite">
          {question || <span className="animate-blink text-muted">Writing a question…</span>}
        </h2>
      </header>

      {!marked ? (
        <>
          <AnswerField value={text} onChange={setText} onSubmit={submit} autoFocus disabled={busy || !question} placeholder="Answer from memory…" rows={3} />
          {hint && (
            <p className="flex gap-2.5 rounded-xl bg-surface-2 p-3 text-[0.9375rem] leading-snug">
              <Lightbulb className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {hint}
            </p>
          )}
          <Button size="lg" onClick={submit} disabled={busy || !text.trim() || !question} className="w-full">
            {busy ? <Spinner /> : null} Check
          </Button>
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
              <button type="button" onClick={onRemove} disabled={busy} className={cn(pill, "border-dashed")} title="Remove this connection from the notebook">
                Wrong, remove it
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="animate-pop space-y-4" data-verdict={marked.verdict}>
          {myAnswer && <p className="hand ml-auto w-fit max-w-[90%] -rotate-1 whitespace-pre-wrap rounded-2xl rounded-br-md border border-ink/15 bg-surface px-4 py-2.5 text-[1.375rem] !leading-tight !text-ink">{myAnswer}</p>}
          <div className={cn("relative rounded-2xl border-[1.5px] p-4", marked.verdict === "correct" ? "border-ink bg-ink text-on-primary shadow-[4px_4px_0_0_var(--spot)]" : marked.verdict === "partial" ? "border-ink bg-surface shadow-[var(--print)]" : "border-dashed border-spot bg-spot-soft/50")}>
            {marked.verdict === "correct" && !marked.result.removed && <Burst />}
            <div className="flex items-start justify-between gap-3">
              <div className="ui flex items-center gap-2.5 text-lg font-bold">
                <span className={cn("flex size-9 items-center justify-center rounded-full", marked.verdict === "correct" ? "animate-stamp bg-spot text-on-spot" : marked.verdict === "partial" ? "border-[1.5px] border-ink" : "border-[1.5px] border-spot text-spot")}>
                  {marked.verdict === "correct" ? <Check className="size-5" strokeWidth={3.25} aria-hidden /> : marked.verdict === "partial" ? <Minus className="size-5" strokeWidth={2.5} aria-hidden /> : <X className="size-5" strokeWidth={2.5} aria-hidden />}
                </span>
                {marked.result.removed ? "Removed" : VERDICT[marked.verdict]}
              </div>
              {!marked.result.removed && (
                <Stamp rotate={marked.verdict === "correct" ? -12 : 8} className={cn("shrink-0 text-[0.6875rem]", marked.verdict === "correct" && "text-spot")}>
                  {marked.verdict === "correct" ? (marked.result.rating === 4 ? "Excellent" : "Got it") : marked.verdict === "partial" ? "Almost" : "Again soon"}
                </Stamp>
              )}
            </div>
            <p className="mt-2 text-[0.9375rem] leading-snug opacity-90">{marked.feedback}</p>
          </div>
          {marked.answer && (
            <div className="sheet p-4">
              <Label>{marked.verdict === "correct" ? "From your notes" : "The answer"}</Label>
              <p className="read mt-1.5 whitespace-pre-wrap text-[1.0625rem]">{marked.answer}</p>
              {marked.sources.length > 0 && marked.verdict !== "correct" && (
                <ul className="read mt-3 space-y-1 border-t border-border pt-3 text-[0.875rem] italic text-text-2">
                  {marked.sources.map((s, i) => (
                    <li key={i}>“{s}”</li>
                  ))}
                </ul>
              )}
              {marked.outsideNotes && <p className="ui mt-3 text-[0.75rem] text-muted">Partly beyond your notes: double-check.</p>}
            </div>
          )}
          {onContinue && (
            <Button ref={contRef} size="lg" onClick={onContinue} className="w-full">
              Continue <ArrowRight className="size-5" strokeWidth={2} aria-hidden />
            </Button>
          )}
          {nextDue && !marked.result.removed && <p className="ui text-center text-[0.8125rem] text-text-2">Comes back {nextDue}</p>}
        </div>
      )}
    </article>
  );
}

const pill = "h-10 rounded-full border-[1.5px] border-ink/30 bg-surface px-4 font-semibold text-text-2 hover:border-ink hover:text-text active:scale-[0.97] disabled:opacity-40";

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
        <div className="ui flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold">
          <span className="flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-surface px-3 py-1 shadow-[2px_2px_0_0_var(--ink)]">
            <IdeaIcon item={{ label: frozen.a }} className="size-4" />
            {frozen.a}
          </span>
          <ArrowRight className="size-4 text-spot" strokeWidth={2.5} aria-hidden />
          <span className="flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-surface px-3 py-1 shadow-[2px_2px_0_0_var(--ink)]">
            <IdeaIcon item={{ label: frozen.b }} className="size-4" />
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
