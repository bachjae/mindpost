"use client";
// A written question: answer from memory, get it marked, see what the notes say and when it comes back.
import { noteStudy } from "@/lib/methods";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { Art3D } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { artFor } from "@/components/NotebookArt";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn, TaskOut } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, applyMythReview, conceptById, recordAsked, relatedStatements, removeLink, studyText } from "@/lib/notebook";
import { learnerFor } from "@/lib/learner";
import { questionDepth, ratingFromAttempt } from "@/lib/srs";
import { isGhost, linkVerb, whyQuestion, type Notebook, type QuestionDepth, type Rating } from "@/lib/types";
import { cn, recordStudy } from "@/lib/util";
import { pill, textButton } from "../practice/Stage";
import { Spinner } from "../ui";
import { AnswerField } from "./AnswerField";
import { hintFor } from "@/lib/hint";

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
  nb,
  kicker,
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
  nb?: Notebook;
  kicker: string;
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
    if (marked) contRef.current?.focus({ preventScroll: true });
  }, [marked]);
  const submit = () => {
    if (text.trim() && !busy) onCheck(text.trim());
  };
  // Evidence that says the same as the answer above it adds nothing.
  const sources = marked ? [...new Set(marked.sources)].filter((x) => !marked.answer.includes(x.trim().replace(/[.\s]+$/, ""))).slice(0, 3) : [];
  const tone = !marked || marked.verdict === "correct" ? "text-duo-text" : marked.verdict === "partial" ? "text-text" : "text-miss-text";

  return (
    <article className="flex flex-1 flex-col">
      <div className="animate-rise my-auto py-4 low:py-1">
        <p className="ui flex min-w-0 items-center gap-2.5 text-[0.875rem] text-text-2">
          {nb && <Art3D name={artFor(nb)} eager className="size-9 shrink-0" />}
          <span className="truncate">{kicker}</span>
        </p>
        <h2
          className={cn(
            "serif mt-2 leading-[1.2]!",
            marked || question.length > 220
              ? "text-[1.375rem] sm:text-[1.5rem] low:text-[1.25rem]"
              : question.length > 130
                ? "text-[1.375rem] sm:text-[1.625rem]"
                : "text-[1.625rem] sm:text-[2rem] low:text-[1.5rem]",
          )}
          aria-live="polite"
        >
          {question || <span className="animate-blink text-muted">Writing a question…</span>}
        </h2>

        {!marked ? (
          <>
            <AnswerField value={text} onChange={setText} onSubmit={submit} autoFocus disabled={busy || !question} placeholder="Answer from memory" rows={3} className="mt-6 low:mt-4" />
            {hint && (
              <p className="frost animate-pop-in mt-4 flex items-start gap-3 rounded-[1.25rem] px-5 py-4 text-[0.9375rem] leading-relaxed text-text low:mt-3 low:py-3">
                <Icon3D name="bulb" className="size-7" />
                <span className="min-w-0 pt-0.5">{hint}</span>
              </p>
            )}
          </>
        ) : (
          <div className="animate-pop" data-verdict={marked.verdict}>
            {myAnswer && <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-[0.9375rem] text-text-2">You wrote: {myAnswer}</p>}
            <div className="frost mt-5 rounded-[1.75rem] p-5 sm:p-7 low:mt-3 low:p-5">
              <div className="flex items-center gap-3.5">
                <Icon3D name={marked.verdict === "correct" ? "spark" : marked.verdict === "partial" ? "target" : "bulb"} className="animate-check size-11" />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
                  <p className={cn("serif text-[1.5rem] leading-tight", tone)}>{marked.result.removed ? "Removed" : VERDICT[marked.verdict]}</p>
                  {nextDue && !marked.result.removed && <p className="ui text-[0.875rem] text-text-2">Comes back {nextDue}</p>}
                </div>
              </div>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-text">{marked.feedback}</p>
              {marked.answer && (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="ui text-[0.875rem] text-text-2">{marked.verdict === "correct" ? "From your notes" : "The answer"}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[1rem] leading-relaxed text-text">{marked.answer}</p>
                  {sources.length > 0 && marked.verdict !== "correct" && (
                    <ul className="mt-3 space-y-1 text-[0.875rem] text-text-2 max-sm:low:hidden">
                      {sources.map((s, i) => (
                        <li key={i}>&ldquo;{s}&rdquo;</li>
                      ))}
                    </ul>
                  )}
                  {marked.outsideNotes && <p className="ui mt-3 text-[0.8125rem] text-text-2">Partly beyond your notes, so check it.</p>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 pt-2">
        {!marked ? (
          <div className="flex flex-row-reverse flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <button type="button" onClick={submit} disabled={busy || !text.trim() || !question} title="Press Enter" className={cn(pill, "max-sm:w-full sm:min-w-36")}>
              {busy ? <Spinner /> : null} Check
            </button>
            <div className="flex flex-wrap items-center max-sm:w-full max-sm:justify-center sm:-ml-3.5">
              <button type="button" onClick={onDontKnow} disabled={busy || !question} className={textButton}>
                I don’t know
              </button>
              {onHint && !hint && (
                <button type="button" onClick={onHint} disabled={busy} className={textButton}>
                  Hint
                </button>
              )}
              {onSkip && (
                <button type="button" onClick={onSkip} disabled={busy} className={textButton}>
                  Skip
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  onClick={onRemove}
                  disabled={busy}
                  className={cn(textButton, "text-[0.8125rem] text-muted hover:text-miss-text")}
                  title="Remove this connection from the notebook"
                >
                  Wrong, remove it
                </button>
              )}
            </div>
          </div>
        ) : onContinue ? (
          <div className="flex justify-end">
            <button ref={contRef} type="button" onClick={onContinue} title="Press Enter" className={cn(pill, "max-sm:w-full sm:min-w-36")}>
              Continue <ArrowRight className="size-4" weight="bold" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** Recall one connection between two ideas. */
export function RecallCard({
  nbId,
  mapId,
  linkId,
  onFinished,
  onMarked,
  onSkip,
  exam = false,
}: {
  nbId: string;
  mapId: string;
  linkId: string;
  onFinished?: (r: TutorResult) => void;
  /** Called as soon as the answer is marked, before Continue, so a session can count it. */
  onMarked?: (r: TutorResult) => void;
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
  useEffect(() => {
    if (marked) onMarked?.(marked.result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marked]);

  const notes = nb && src && tgt ? notesContext(studyText(nb), [src.label, tgt.label]) : "";
  const linkCtx = (): TaskIn<"grade">["link"] =>
    src && tgt && link
      ? { source: { label: src.label, description: src.description }, target: { label: tgt.label, description: tgt.description }, type: link.type, explanation: link.explanation }
      : undefined;

  useEffect(() => {
    if (started.current || !src || !tgt || !link || !map) return;
    started.current = true;
    callAi("question", { link: linkCtx()!, notes, depth, previous: (link.asked ?? []).slice(-8), related: relatedStatements(map, link.id), ...(nb ? learnerFor(nb, profile) : {}) })
      .then((r) => r.question)
      .catch(() => whyQuestion(src.label, link.type, tgt.label, nb ? studyText(nb) : undefined))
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
        ...learnerFor(nb, profile),
      });
      const verdict: Verdict = gaveUp || out.verdict === "low_effort" ? "incorrect" : out.verdict;
      if (verdict !== "correct" && !gaveUp) {
        updateNotebook(nbId, (cur) => addWrongAnswer(cur, linkId, question, answer));
        if (out.misconception && src && tgt) updateNotebook(nbId, (cur) => addMyth(cur, out.misconception!, [src.id, tgt.id], mapId)?.nb ?? cur);
      }
      const answerText = out.reveal ? `${out.reveal.answer} ${out.reveal.explanation}`.trim() : verdict === "correct" ? (out.sources[0] ? `“${out.sources[0]}”` : "") : fallbackAnswer();
      const feedback = gaveUp
        ? "No problem. Read the answer, then you’ll see this one again soon."
        : verdict === "correct" && hint
          ? "Right, with a hint. You’ll see this one again sooner."
          : out.feedback;
      setMarked({ verdict, feedback, answer: answerText, sources: out.sources, outsideNotes: out.outsideNotes, result: finish(verdict, out.excellent) });
    } catch {
      setMarked({
        verdict: "incorrect",
        feedback: "Couldn’t mark this one. Compare your answer with the notes.",
        answer: fallbackAnswer(),
        sources: [],
        outsideNotes: false,
        result: finish("incorrect", false),
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    updateNotebook(nbId, (cur) => removeLink(cur, mapId, linkId));
    setMarked({
      verdict: "correct",
      feedback: "Taken out of this notebook. It won’t be asked again.",
      answer: "",
      sources: [],
      outsideNotes: false,
      result: { rating: 3, starsLit: 0, correct: true, removed: true },
    });
  };

  // The two ideas are named above the question only when the question itself doesn't name them.
  const asksBoth = !question || [frozen.a, frozen.b].every((x) => question.toLowerCase().includes(x.toLowerCase()));
  const updated = getNotebook(nbId)
    ?.maps.find((m) => m.id === mapId)
    ?.links.find((l) => l.id === linkId);

  return (
    <Shell
      nb={nb}
      kicker={asksBoth ? frozen.topic : `${frozen.topic}: ${frozen.a} and ${frozen.b}`}
      question={question}
      busy={busy}
      marked={marked}
      hint={hint}
      onHint={() => setHint(hintFor(frozen.a, frozen.b, [src?.description, tgt?.description, link?.explanation].filter(Boolean).join(" ")))}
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
export function MisconceptionCard({
  nbId,
  mythId,
  onFinished,
  onMarked,
  onSkip,
}: {
  nbId: string;
  mythId: string;
  onFinished?: (r: TutorResult) => void;
  onMarked?: (r: TutorResult) => void;
  onSkip?: () => void;
}) {
  const { getNotebook, updateNotebook, updateProfile, profile } = useLinkly();
  const nb = getNotebook(nbId);
  const myth = nb?.myths.find((m) => m.id === mythId);
  const [frozen] = useState(() => ({ title: myth?.title ?? "", statement: myth?.statement ?? "", correction: myth?.correction ?? "" }));
  const question = `“${frozen.statement}” What is wrong with that idea?`;
  const [busy, setBusy] = useState(false);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [mine, setMine] = useState("");
  useEffect(() => {
    if (marked) onMarked?.(marked.result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marked]);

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
      const out = await callAi("grade", {
        mode: "myth",
        myth: { statement: frozen.statement, correction: frozen.correction },
        question,
        answer,
        attempt: 3,
        mustReveal: true,
        notes: notesContext(studyText(nb), [frozen.title]),
        recentWrong: [],
        ...learnerFor(nb, profile),
      });
      const verdict: Verdict = gaveUp || out.verdict === "low_effort" ? "incorrect" : out.verdict;
      setMarked({
        verdict,
        feedback: gaveUp ? "Read the correction below. This one comes back soon." : out.feedback,
        answer: frozen.correction,
        sources: out.sources,
        outsideNotes: out.outsideNotes,
        result: finish(verdict === "correct"),
      });
    } catch {
      setMarked({
        verdict: "incorrect",
        feedback: "Couldn’t mark this one. Compare your answer with the correction.",
        answer: frozen.correction,
        sources: [],
        outsideNotes: false,
        result: finish(false),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell
      nb={nb}
      kicker="A mix-up to clear up"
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
