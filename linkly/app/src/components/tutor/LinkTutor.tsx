"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, conceptById } from "@/lib/notebook";
import { linkLevel, LEVEL_LABELS, ratingFromAttempt } from "@/lib/srs";
import { linkVerb, type ChatMessage, type Rating } from "@/lib/types";
import { isLowEffort, recordStudy } from "@/lib/util";
import { useToast } from "../Toast";
import { Button, Badge } from "../ui";
import { AnswerBox } from "./AnswerBox";
import { Bubble, Typing } from "./Bubbles";

export interface TutorResult {
  rating: Rating;
  starsLit: number;
  correct: boolean;
  mythTitle?: string;
}

const MAX_ATTEMPTS = 3;

function dueText(iso?: string) {
  if (!iso) return "";
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return "later today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** Socratic questioning on one link, with the hint ladder. */
export function LinkTutor({
  nbId,
  mapId,
  linkId,
  onFinished,
  onSkip,
}: {
  nbId: string;
  mapId: string;
  linkId: string;
  onFinished?: (r: TutorResult) => void;
  onSkip?: () => void;
}) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const link = map?.links.find((l) => l.id === linkId);
  const src = map && link ? conceptById(map, link.source) : undefined;
  const tgt = map && link ? conceptById(map, link.target) : undefined;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [hints, setHints] = useState(0);
  const [lastAnswer, setLastAnswer] = useState("");
  const [result, setResult] = useState<TutorResult | null>(null);
  const [checkPending, setCheckPending] = useState(false);
  const started = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);

  const linkCtx = (): TaskIn<"grade">["link"] =>
    src && tgt && link
      ? {
          source: { label: src.label, description: src.description },
          target: { label: tgt.label, description: tgt.description },
          type: link.type,
          explanation: link.explanation,
        }
      : undefined;

  const notes = nb && src && tgt ? notesContext(nb.notes, [src.label, tgt.label]) : "";

  useEffect(() => {
    if (started.current || !src || !tgt || !link) return;
    started.current = true;
    const ctx = linkCtx()!;
    callAi("question", { link: ctx, notes })
      .then((r) => r.question)
      .catch(() => `Why does ${src.label} ${linkVerb(link.type)} ${tgt.label}?`)
      .then((q) => {
        setQuestion(q);
        setMessages([{ role: "lin", text: q, kind: "question" }]);
        setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, tgt, link]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  if (!nb || !map || !link || !src || !tgt) {
    return <p className="p-4 text-text-2">This link no longer exists.</p>;
  }

  const finish = (opts: { correct: boolean; revealed: boolean; excellent?: boolean; hintsUsed: number }, mythTitle?: string) => {
    const rating = ratingFromAttempt({ hintsUsed: opts.hintsUsed, revealed: opts.revealed, excellent: opts.excellent });
    let starsLit = 0;
    updateNotebook(nbId, (cur) => {
      const r = applyLinkReview(cur, mapId, linkId, { rating, hintsUsed: opts.hintsUsed, revealed: opts.revealed });
      starsLit = r.starsLit;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: opts.correct ? 1 : 0, starsLit }));
    if (starsLit > 0) toast(`+${starsLit} star${starsLit > 1 ? "s" : ""} lit in your sky!`, "good");
    setResult({ rating, starsLit, correct: opts.correct, mythTitle });
  };

  const grade = async (answer: string, mustReveal: boolean, attemptNo: number) => {
    setBusy(true);
    try {
      const out = await callAi("grade", {
        mode: "link",
        link: linkCtx(),
        question,
        answer,
        attempt: Math.min(MAX_ATTEMPTS, Math.max(1, attemptNo)),
        mustReveal,
        notes,
        recentWrong: nb.wrongAnswers.slice(-6).map((w) => ({ question: w.question, answer: w.answer })),
      });
      if (out.verdict === "low_effort" && !mustReveal) {
        setAttempts((a) => Math.max(0, a - 1));
        setMessages((m) => [...m, { role: "lin", text: `${out.feedback} ${out.followUp}`.trim(), kind: "nudge" }]);
        return;
      }
      let mythTitle: string | undefined;
      if (out.verdict !== "correct") {
        updateNotebook(nbId, (cur) => addWrongAnswer(cur, linkId, question, answer));
        if (out.misconception) {
          updateNotebook(nbId, (cur) => {
            const res = addMyth(cur, out.misconception!, [src.id, tgt.id], mapId);
            if (res) mythTitle = res.myth.title;
            return res ? res.nb : cur;
          });
          if (mythTitle) toast(`Lin spotted a myth: “${mythTitle}”. It's now a myth card to bust.`, "info");
        }
      }
      if (out.verdict === "correct") {
        setMessages((m) => [...m, { role: "lin", text: out.feedback, kind: "praise", sources: out.sources, outsideNotes: out.outsideNotes }]);
        finish({ correct: true, revealed: false, excellent: out.excellent, hintsUsed: hints });
      } else if (out.reveal) {
        setMessages((m) => [
          ...m,
          { role: "lin", text: out.feedback, kind: "nudge" },
          { role: "lin", text: `${out.reveal!.answer}\n\n${out.reveal!.explanation}`, kind: "reveal", sources: out.sources, outsideNotes: out.outsideNotes },
          { role: "lin", text: out.reveal!.checkQuestion, kind: "check" },
        ]);
        setCheckPending(true);
        finish({ correct: false, revealed: true, hintsUsed: hints }, mythTitle);
      } else {
        setHints((h) => h + 1);
        setMessages((m) => [
          ...m,
          { role: "lin", text: out.feedback, kind: "nudge" },
          { role: "lin", text: out.followUp, kind: "hint", sources: out.sources, outsideNotes: out.outsideNotes },
        ]);
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "lin", text: e instanceof Error ? e.message : "Something went wrong.", kind: "nudge" }]);
      if (!mustReveal) setAttempts((a) => Math.max(0, a - 1));
    } finally {
      setBusy(false);
    }
  };

  const submit = (answer: string) => {
    setMessages((m) => [...m, { role: "student", text: answer }]);
    if (checkPending) {
      setCheckPending(false);
      setMessages((m) => [...m, { role: "lin", text: "Nice, saying it in your own words helps it stick. We'll come back to this link soon.", kind: "praise" }]);
      return;
    }
    if (isLowEffort(answer)) {
      setMessages((m) => [...m, { role: "lin", text: "Give it a real try. Even a rough guess helps me help you!", kind: "nudge" }]);
      return;
    }
    const next = attempts + 1;
    setAttempts(next);
    setLastAnswer(answer);
    grade(answer, next >= MAX_ATTEMPTS, next);
  };

  const hintLabels = (() => {
    let n = 0;
    return messages.map((m) => (m.kind === "hint" ? `Hint ${++n} of ${MAX_ATTEMPTS - 1}` : undefined));
  })();

  const updated = getNotebook(nbId)?.maps.find((m) => m.id === mapId)?.links.find((l) => l.id === linkId);
  const level = updated ? linkLevel(updated) : "new";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border px-4 py-3">
        <div className="text-xs font-bold uppercase tracking-wide text-text-2">Lin is asking about</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-bold">
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{src.label}</span>
          <ArrowRight className="size-4 text-muted" aria-hidden />
          <span className="text-sm text-primary">{linkVerb(link.type)}</span>
          <ArrowRight className="size-4 text-muted" aria-hidden />
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{tgt.label}</span>
        </div>
      </div>
      <div ref={logRef} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <Bubble key={i} msg={m} hintLabel={hintLabels[i]} />
        ))}
        {busy && <Typing />}
        {result && !checkPending && (
          <div className="animate-pop rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">{result.correct ? "Link strengthened" : "We'll practice this one again"}</span>
              <Badge tone={level === "strong" ? "good" : level === "learning" ? "warn" : level === "weak" ? "bad" : "neutral"}>{LEVEL_LABELS[level]}</Badge>
            </div>
            <p className="mt-1 text-sm text-text-2">Next review {dueText(updated?.card?.due)}.</p>
            {onFinished && (
              <Button className="mt-3 w-full" onClick={() => onFinished(result)} autoFocus>
                Continue
              </Button>
            )}
          </div>
        )}
      </div>
      {(!result || checkPending) && (
        <AnswerBox
          onSubmit={submit}
          disabled={busy || !question}
          autoFocus
          placeholder={checkPending ? "Say it back in your own words…" : "Explain why…"}
          chips={
            checkPending
              ? [{ label: "Skip", onClick: () => setCheckPending(false) }]
              : [
                  ...(attempts >= 2 ? [{ label: "Show me the answer", onClick: () => grade(lastAnswer || "(no answer)", true, MAX_ATTEMPTS) }] : []),
                  ...(onSkip ? [{ label: "Skip for now", onClick: onSkip }] : []),
                ]
          }
        />
      )}
    </div>
  );
}
