"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import type { TaskIn } from "@/lib/ai/schemas";
import { addMyth, addWrongAnswer, applyLinkReview, conceptById, recordAsked, relatedStatements, removeLink, updateMap } from "@/lib/notebook";
import { diagramInput } from "@/lib/lesson";
import { linkLevel, LEVEL_LABELS, questionDepth, ratingFromAttempt } from "@/lib/srs";
import { isGhost, linkVerb, whyQuestion, type ChatMessage, type QuestionDepth, type Rating } from "@/lib/types";
import { linkLine } from "@/lib/lines";
import { cn, isLowEffort, recordStudy } from "@/lib/util";
import { useToast } from "../Toast";
import { Glyph } from "../art/glyphs";
import { glyphFor, tintFor } from "@/lib/art/match";
import { Ky, Lin } from "../Lin";
import { Button, Badge } from "../ui";
import { AnswerBox } from "./AnswerBox";
import { Bubble, Typing } from "./Bubbles";

export interface TutorResult {
  rating: Rating;
  starsLit: number;
  correct: boolean;
  mythTitle?: string;
  /** The student argued Lin's link away. */
  removed?: boolean;
}

const MAX_ATTEMPTS = 3;

const DEPTH_LABEL: Record<QuestionDepth, string> = { explain: "Explain", apply: "Apply it", transfer: "What if?" };

function dueText(iso?: string) {
  if (!iso) return "";
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return "later today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

/** Socratic questioning on one link, with the hint ladder. `test` mode: one try, then the answer. */
export function LinkTutor({
  nbId,
  mapId,
  linkId,
  onFinished,
  onSkip,
  test = false,
}: {
  nbId: string;
  mapId: string;
  linkId: string;
  onFinished?: (r: TutorResult) => void;
  onSkip?: () => void;
  test?: boolean;
}) {
  const { getNotebook, updateNotebook, updateProfile } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const link = map?.links.find((l) => l.id === linkId);
  const src = map && link ? conceptById(map, link.source) : undefined;
  const tgt = map && link ? conceptById(map, link.target) : undefined;

  // Fixed for the whole exchange, even after the review changes the link.
  const [ghost] = useState(() => (link ? isGhost(link) : false));
  const [depth] = useState<QuestionDepth>(() => (link ? (test && link.card ? "apply" : questionDepth(link)) : "explain"));
  const maxAttempts = test ? 1 : MAX_ATTEMPTS;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(true);
  const [attempts, setAttempts] = useState(0);
  const [hints, setHints] = useState(0);
  const [lastAnswer, setLastAnswer] = useState("");
  const [result, setResult] = useState<TutorResult | null>(null);
  const [checkPending, setCheckPending] = useState(false);
  const [challenging, setChallenging] = useState(false);
  const [challenged, setChallenged] = useState(false);
  const [picture, setPicture] = useState<"none" | "loading" | "shown" | "failed">("none");
  const started = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);

  const linkCtx = (): TaskIn<"grade">["link"] =>
    src && tgt && link
      ? {
          source: { label: src.label, description: src.description },
          target: { label: tgt.label, description: tgt.description },
          type: link.type,
          explanation: link.explanation,
          reason: link.reason,
        }
      : undefined;

  const notes = nb && src && tgt ? notesContext(nb.notes, [src.label, tgt.label]) : "";

  useEffect(() => {
    if (started.current || !src || !tgt || !link || !map) return;
    started.current = true;
    const ctx = linkCtx()!;
    const previous = (link.asked ?? []).slice(-8);
    callAi("question", { link: ctx, notes, depth, previous, related: relatedStatements(map, link.id) })
      .then((r) => r.question)
      .catch(() => whyQuestion(src.label, link.type, tgt.label))
      .then((q) => {
        setQuestion(q);
        const intro: ChatMessage[] = ghost
          ? [{ role: "lin", text: `I think ${src.label} ${linkVerb(link.type)} ${tgt.label}. Explain it in your own words to make this link yours.`, kind: "nudge" }]
          : [];
        setMessages([...intro, { role: "lin", text: q, kind: "question" }]);
        updateNotebook(nbId, (cur) => recordAsked(cur, mapId, linkId, q));
        setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, tgt, link]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  if (!result && (!nb || !map || !link || !src || !tgt)) {
    return <p className="p-4 text-text-2">This link no longer exists.</p>;
  }
  // After a successful challenge the link is gone; keep showing the exchange.
  const srcLabel = src?.label ?? "";
  const tgtLabel = tgt?.label ?? "";

  const finish = (opts: { correct: boolean; revealed: boolean; excellent?: boolean; hintsUsed: number }, mythTitle?: string) => {
    const rating = ratingFromAttempt({ hintsUsed: opts.hintsUsed, revealed: opts.revealed, excellent: opts.excellent });
    let starsLit = 0;
    updateNotebook(nbId, (cur) => {
      const r = applyLinkReview(cur, mapId, linkId, { rating, hintsUsed: opts.hintsUsed, revealed: opts.revealed });
      starsLit = r.starsLit;
      return r.nb;
    });
    updateProfile((p) => recordStudy(p, { reviews: 1, correct: opts.correct ? 1 : 0, starsLit }));
    if (starsLit > 0) toast(`+${starsLit} idea${starsLit > 1 ? "s" : ""} learned!`, "good");
    setResult({ rating, starsLit, correct: opts.correct, mythTitle });
  };

  /** A diagram of this link and its neighbours, as a visual hint. Drawn once, then kept on the link. */
  const showPicture = async () => {
    if (!nb || !map || !link || picture === "loading" || picture === "shown") return;
    setPicture("loading");
    try {
      const d = link.hintDiagram ?? (await callAi("diagram", diagramInput(nb, map, linkId)));
      if (!link.hintDiagram) updateNotebook(nbId, (cur) => updateMap(cur, mapId, (m) => ({ ...m, links: m.links.map((l) => (l.id === linkId ? { ...l, hintDiagram: d } : l)) })));
      setMessages((m) => [...m, { role: "lin", text: "Here's a picture of how these ideas fit together. Tap the boxes, then try again.", diagram: d }]);
      setPicture("shown");
    } catch {
      setPicture("failed");
    }
  };

  const grade = async (answer: string, mustReveal: boolean, attemptNo: number) => {
    if (!nb) return;
    setBusy(true);
    try {
      const out = await callAi("grade", {
        mode: "link",
        link: linkCtx(),
        question,
        answer,
        attempt: Math.min(MAX_ATTEMPTS, Math.max(1, attemptNo)),
        mustReveal,
        depth,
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
        if (out.misconception && src && tgt) {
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
          ...(test ? [] : [{ role: "lin" as const, text: out.reveal!.checkQuestion, kind: "check" as const }]),
        ]);
        if (!test) setCheckPending(true);
        finish({ correct: false, revealed: true, hintsUsed: hints }, mythTitle);
      } else if (mustReveal) {
        // The model forgot the reveal on the last rung; don't leave the student stuck.
        setMessages((m) => [...m, { role: "lin", text: out.feedback, kind: "nudge" }, { role: "lin", text: out.followUp || "Let's look at this one again next time.", kind: "reveal" }]);
        finish({ correct: false, revealed: true, hintsUsed: hints }, mythTitle);
      } else {
        setHints((h) => h + 1);
        setMessages((m) => [
          ...m,
          { role: "lin", text: out.feedback, kind: "nudge" },
          { role: "lin", text: out.followUp, kind: "hint", sources: out.sources, outsideNotes: out.outsideNotes },
        ]);
        // First miss: words alone didn't do it, so show a picture too.
        if (hints === 0) void showPicture();
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "lin", text: e instanceof Error ? e.message : "Something went wrong.", kind: "nudge" }]);
      if (!mustReveal) setAttempts((a) => Math.max(0, a - 1));
    } finally {
      setBusy(false);
    }
  };

  const argue = async (argument: string) => {
    setBusy(true);
    try {
      const out = await callAi("challenge", { link: linkCtx()!, argument, notes });
      setChallenging(false);
      setChallenged(true);
      if (out.verdict === "remove") {
        setMessages((m) => [...m, { role: "lin", text: out.feedback, kind: "praise", sources: out.sources, outsideNotes: out.outsideNotes }]);
        updateNotebook(nbId, (cur) => removeLink(cur, mapId, linkId));
        updateProfile((p) => recordStudy(p, { reviews: 1, correct: 1 }));
        setResult({ rating: 3, starsLit: 0, correct: true, removed: true });
      } else {
        setMessages((m) => [
          ...m,
          { role: "lin", text: out.feedback, kind: "hint", sources: out.sources, outsideNotes: out.outsideNotes },
          { role: "lin", text: question, kind: "question" },
        ]);
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "lin", text: e instanceof Error ? e.message : "Something went wrong.", kind: "nudge" }]);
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
      const text = challenging ? "Tell me why you think they don't belong together. A rough reason is fine." : "Give it a real try. Even a rough guess helps me help you!";
      setMessages((m) => [...m, { role: "lin", text, kind: "nudge" }]);
      return;
    }
    if (challenging) {
      void argue(answer);
      return;
    }
    const next = attempts + 1;
    setAttempts(next);
    setLastAnswer(answer);
    void grade(answer, next >= maxAttempts, next);
  };

  const startChallenge = () => {
    setChallenging(true);
    setMessages((m) => [...m, { role: "lin", text: `Okay, convince me! Why don't ${srcLabel} and ${tgtLabel} belong together like this?`, kind: "question" }]);
  };

  const hintLabels = (() => {
    let n = 0;
    return messages.map((m) => (m.kind === "hint" && !challenged ? `Hint ${++n} of ${MAX_ATTEMPTS - 1}` : m.kind === "hint" ? "Hint" : undefined));
  })();

  const updated = getNotebook(nbId)?.maps.find((m) => m.id === mapId)?.links.find((l) => l.id === linkId);
  const level = updated ? linkLevel(updated) : "new";
  const canChallenge = ghost && !challenged && !challenging && attempts === 0 && !result;

  const chips = checkPending
    ? [{ label: "Skip", onClick: () => setCheckPending(false) }]
    : challenging
      ? [{ label: "Never mind, I'll explain it", onClick: () => { setChallenging(false); setMessages((m) => [...m, { role: "lin", text: question, kind: "question" }]); } }]
      : [
          ...(!test && attempts >= 1 && (picture === "none" || picture === "failed") ? [{ label: "Show me a picture", onClick: () => void showPicture() }] : []),
          ...(!test && attempts >= 2 ? [{ label: "Show me the answer", onClick: () => void grade(lastAnswer || "(no answer)", true, MAX_ATTEMPTS) }] : []),
          ...(canChallenge ? [{ label: "These aren't related", onClick: startChallenge }] : []),
          ...(onSkip ? [{ label: "Skip for now", onClick: onSkip }] : []),
        ];

  const tint = link ? linkLine(link.type).color : "var(--border-strong)";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b-2 border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold text-text-2">{ghost ? "Lin thinks these are linked" : "Lin is asking about"}</span>
          <Badge tone={depth === "explain" ? "info" : depth === "apply" ? "warn" : "good"} className="ml-auto">
            {test ? "Practice test" : DEPTH_LABEL[depth]}
          </Badge>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-black">
          <span className="flex items-center gap-1.5 rounded-xl border-2 py-1 pl-1.5 pr-2.5" style={{ background: `color-mix(in srgb, ${tint} 12%, var(--surface))`, borderColor: `color-mix(in srgb, ${tint} 35%, var(--surface))` }}>
            <Glyph name={glyphFor(srcLabel) || "?"} label={srcLabel} tint={tintFor(srcLabel)} size={30} className="shrink-0" />
            {srcLabel}
          </span>
          <span className={cn("rounded-full border-2 px-2.5 py-0.5 text-[0.8125rem] font-extrabold", ghost && "border-dashed")} style={{ borderColor: tint, color: "var(--text)" }}>
            {link ? linkVerb(link.type) : "…"}
          </span>
          <ArrowRight className="size-4 text-text-2" strokeWidth={3} aria-hidden />
          <span className="flex items-center gap-1.5 rounded-xl border-2 py-1 pl-1.5 pr-2.5" style={{ background: `color-mix(in srgb, ${tint} 12%, var(--surface))`, borderColor: `color-mix(in srgb, ${tint} 35%, var(--surface))` }}>
            <Glyph name={glyphFor(tgtLabel) || "?"} label={tgtLabel} tint={tintFor(tgtLabel)} size={30} className="shrink-0" />
            {tgtLabel}
          </span>
        </div>
      </div>
      <div ref={logRef} role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <Bubble key={i} msg={m} hintLabel={hintLabels[i]} />
        ))}
        {(busy || picture === "loading") && <Typing label={picture === "loading" && !busy ? "Lin is drawing a picture…" : undefined} />}
        {result && !checkPending && (
          <div className={cn("animate-pop rounded-3xl border-2 p-4", result.correct || result.removed ? "border-green/25 bg-green-soft" : "border-border bg-surface-2")}>
            {result.removed ? (
              <>
                <span className="text-lg font-black">Link removed</span>
                <p className="mt-1 text-sm font-semibold text-text-2">Questioning a link is real thinking too. Nice work.</p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  {result.correct ? <Ky mood="celebrate" size={52} /> : <Lin mood="wink" size={52} />}
                  <span className="mr-auto text-lg font-black">{result.correct ? (ghost ? "Link added to your map" : "Link strengthened") : "We'll practice this one again"}</span>
                  <Badge tone={level === "strong" ? "good" : level === "learning" ? "warn" : level === "weak" ? "bad" : "neutral"}>{LEVEL_LABELS[level]}</Badge>
                </div>
                <p className="mt-1 text-sm font-semibold text-text-2">Next review {dueText(updated?.card?.due)}.</p>
              </>
            )}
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
          placeholder={checkPending ? "Say it back in your own words…" : challenging ? "Why aren't they related?" : depth === "apply" ? "Use the link to explain…" : "Explain why…"}
          chips={chips}
        />
      )}
    </div>
  );
}
