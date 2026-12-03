"use client";
// Explain it back (Feynman technique): teach a topic from memory, then inspect exact coverage & missing concepts.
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
import { Check, Eye, EyeOff } from "lucide-react";
import { useToast } from "../Toast";
import { Sparkles } from "@/components/Icon3D";
import { IdeaIcon } from "../learn/icons";
import { ButtonLink, EmptyState, Label, Ring, Spinner } from "../ui";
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
      <EmptyState title="Topic not found" body="It may have been deleted.">
        <ButtonLink href="/home">Back to the library</ButtonLink>
      </EmptyState>
    );
  }

  const submit = async () => {
    if (text.trim().length < 20) return setError("Write or say a few sentences first: enough to teach someone who has never seen this.");
    setBusy(true);
    setError(null);
    try {
      const out = await callAi("explain", {
        notes: notesContext(studyText(nb), map.concepts.map((c) => c.label)),
        topic: map.title,
        concepts: map.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })),
        links: map.links.slice(0, 24).map((l) => linkStatement(map, l)),
        explanation: text.trim(),
      });
      const r: ExplainResult = { ...out, score: Math.round(out.score), at: new Date().toISOString(), text: text.trim() };
      updateNotebook(nbId, (cur) => addRecap(updateMap(cur, mapId, (m) => ({ ...m, explain: r })), explainRecap(r, map.title)));
      setKept(false);
      updateProfile((p) => noteStudy(recordStudy(p, { reviews: 1, correct: r.score >= 70 ? 1 : 0 }), "explain", map.links.map((l) => ({ id: l.id }))));
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  if (result) {
    const gaps = result.missing.length + result.incorrect.length;
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-12">
        <SessionBar back={`/nb/${nbId}/study`} title={`Explain · ${map.title}`} />
        <header className="card-hue p-6" data-hue={gaps === 0 ? 1 : 5}>
          <div className="flex items-center gap-4">
            <Ring
              value={result.score / 100}
              size={96}
              stroke={8}
              color={result.score >= 70 ? "#10b981" : "var(--accent)"}
              label={`Coverage ${result.score}%`}
            >
              <span className="mono text-[1.625rem] font-semibold leading-none">{result.score}%</span>
              <span className="ui mt-0.5 text-[0.6875rem] text-text-2">Coverage</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <p className="mono text-[0.75rem] font-semibold uppercase tracking-wider text-text-2">
                {gaps === 0 ? "Full marks" : result.score >= 70 ? "Nearly there" : "Keep at it"}
              </p>
              <h1 className="mt-1 text-[1.625rem] font-semibold leading-tight tracking-tight">
                {gaps === 0 ? "Nothing missing." : `${gaps} ${gaps === 1 ? "gap" : "gaps"} to close.`}
              </h1>
            </div>
          </div>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-text-2">{result.feedback}</p>
        </header>

        {result.incorrect.length > 0 && (
          <section>
            <Label className="!text-text">Not quite right</Label>
            <ul className="mt-2 space-y-2">
              {result.incorrect.map((x, i) => (
                <li key={i} className="rounded-2xl border border-[#f43f5e]/30 bg-[#f43f5e]/8 p-4">
                  <p className="text-[0.875rem] text-miss-text line-through decoration-[#f43f5e]/60">{x.said}</p>
                  <p className="mt-1.5 text-[0.9375rem] text-text">{x.fix}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.missing.length > 0 && (
          <section>
            <Label className="!text-text">You left out</Label>
            <ul className="mt-2 space-y-2">
              {result.missing.map((x, i) => (
                <li key={i} className="sheet flex gap-3 p-4">
                  <IdeaIcon item={{ label: x.idea, detail: x.fix }} className="mt-0.5 size-5 shrink-0 text-accent" />
                  <span className="min-w-0">
                    <span className="ui block text-[0.9375rem] font-semibold text-text">{x.idea}</span>
                    <span className="mt-0.5 block text-[0.875rem] leading-relaxed text-text-2">{x.fix}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.covered.length > 0 && (
          <section>
            <Label>You explained</Label>
            <ul className="ui mt-2 flex flex-wrap gap-1.5">
              {result.covered.map((c) => (
                <li
                  key={c}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#10b981]/30 bg-[#10b981]/10 px-3 py-1.5 text-[0.8125rem] font-medium text-duo-text"
                >
                  <Check className="size-3.5" strokeWidth={2.75} aria-hidden="true" /> {c}
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.followUp && (
          <div className="sheet p-4.5">
            <span className="label mb-1 block">Try this next</span>
            <p className="text-[0.9375rem] font-medium leading-relaxed text-text">{result.followUp}</p>
          </div>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {gaps > 0 && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setText("");
                setRound((r) => r + 1);
              }}
              className="btn-accent ui inline-flex h-11 items-center justify-center rounded-xl px-6 text-[0.875rem] font-semibold"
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
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--track)] px-6 text-[0.9375rem] font-medium transition-colors hover:bg-surface-3 disabled:opacity-60"
            >
              {kept ? "Gaps are in your flashcards" : "Keep the gaps as cards"}
            </button>
          )}
          <ButtonLink href={`/nb/${nbId}/study`} variant={gaps > 0 ? "secondary" : "primary"} className="rounded-xl">
            Done
          </ButtonLink>
          <ButtonLink
            href={result.missing[0] ? `/nb/${nbId}/ask?q=${encodeURIComponent(`Explain ${result.missing[0].idea} to me`)}` : `/nb/${nbId}/ask?mode=drill&q=${encodeURIComponent(map.title)}`}
            variant="ghost"
            className="rounded-xl"
          >
            Talk it through
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-12">
      <SessionBar back={`/nb/${nbId}/study`} title={`Explain it back${round > 1 ? ` · attempt ${round}` : ""}`} />
      <header className="card-hue space-y-2 p-6" data-hue={1}>
        <Label className="mono text-[0.75rem] uppercase tracking-wider">Feynman Recall</Label>
        <h1 className="text-[1.625rem] font-semibold leading-tight tracking-tight">{map.title}</h1>
        <p className="text-[0.9375rem] leading-relaxed text-text-2">No peeking. Explain what each idea is and how they connect in your own words.</p>
      </header>
      <AnswerField
        value={text}
        onChange={setText}
        rows={6}
        autoFocus
        disabled={busy}
        label="Your explanation"
        placeholder="Start with the core mechanism, then walk through each step…"
      />
      {error && (
        <p role="alert" className="ui rounded-xl border border-[#f43f5e]/35 bg-[#f43f5e]/10 p-3.5 text-[0.875rem] font-medium text-miss-text">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void submit()}
        disabled={busy || !text.trim()}
        className="btn-accent ui flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.9375rem] font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
      >
        {busy ? <Spinner /> : <Sparkles className="size-4" aria-hidden="true" />} Find my gaps
      </button>
      <div className="ui flex items-center justify-between text-[0.8125rem] text-text-2">
        <span className="mono">{words} words</span>
        <button
          type="button"
          className="btn-soft inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 font-medium text-text-2 hover:text-text"
          onClick={() => setShowDiagram((v) => !v)}
          aria-expanded={showDiagram}
        >
          {showDiagram ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
          {showDiagram ? "Hide diagram" : "Peek at diagram"}
        </button>
      </div>
      {showDiagram && (
        <div className="sheet p-3">
          <DiagramView diagram={topicDiagram(map)} compact titled={false} />
        </div>
      )}
    </div>
  );
}
