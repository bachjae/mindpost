"use client";
// Explain it back (the Feynman technique): teach a topic from memory, then see exactly what was missing.
import { useState } from "react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { callAi, notesContext } from "@/lib/ai/client";
import { linkStatement } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import type { ExplainResult } from "@/lib/types";
import { recordStudy } from "@/lib/util";
import { DiagramView } from "../learn/DiagramView";
import { topicDiagram } from "@/lib/diagram";
import { Check } from "lucide-react";
import { IdeaIcon } from "../learn/icons";
import { Burst, Button, ButtonLink, EmptyState, Label, Ring, Spinner, Stamp } from "../ui";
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
        notes: notesContext(nb.notes, map.concepts.map((c) => c.label)),
        topic: map.title,
        concepts: map.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })),
        links: map.links.slice(0, 24).map((l) => linkStatement(map, l)),
        explanation: text.trim(),
      });
      const r: ExplainResult = { ...out, score: Math.round(out.score), at: new Date().toISOString(), text: text.trim() };
      updateNotebook(nbId, (cur) => updateMap(cur, mapId, (m) => ({ ...m, explain: r })));
      updateProfile((p) => recordStudy(p, { reviews: 1, correct: r.score >= 70 ? 1 : 0 }));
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
      <div className="mx-auto max-w-xl space-y-5">
        <SessionBar back={`/nb/${nbId}/study`} title={`Explain · ${map.title}`} />
        <header className="sheet-ink dot-grid relative overflow-hidden p-5">
          {gaps === 0 && <Burst count={16} />}
          <div className="flex items-center gap-4">
            <Ring value={result.score / 100} size={92} stroke={9} track="color-mix(in srgb, var(--on-primary) 16%, transparent)" label={`Coverage ${result.score}%`}>
              <span className="font-display text-2xl font-bold leading-none tabular-nums">{result.score}%</span>
              <span className="ui text-[0.5625rem] font-bold uppercase tracking-[0.1em] opacity-60">Coverage</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <Stamp rotate={-6} className="text-[0.625rem]">
                {gaps === 0 ? "Full marks" : result.score >= 70 ? "Nearly there" : "Keep at it"}
              </Stamp>
              <h1 className="mt-2 font-display text-[1.75rem] leading-tight">{gaps === 0 ? "Nothing missing." : `${gaps} ${gaps === 1 ? "gap" : "gaps"} to close.`}</h1>
            </div>
          </div>
          <p className="mt-4 text-[0.9375rem] opacity-90">{result.feedback}</p>
        </header>

        {result.incorrect.length > 0 && (
          <section>
            <Label className="!text-text">Not quite right</Label>
            <ul className="sheet mt-2 divide-y divide-border px-4">
              {result.incorrect.map((x, i) => (
                <li key={i} className="py-3">
                  <p className="text-text-2 line-through decoration-1">{x.said}</p>
                  <p className="mt-1">{x.fix}</p>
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
                <li key={i} className="sheet flex gap-3 p-3.5">
                  <IdeaIcon item={{ label: x.idea, detail: x.fix }} className="mt-0.5 size-5 shrink-0" />
                  <span className="min-w-0">
                    <span className="ui block text-[0.9375rem] font-semibold">{x.idea}</span>
                    <span className="mt-0.5 block text-[0.9375rem] leading-snug text-text-2">{x.fix}</span>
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
                <li key={c} className="flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[0.75rem] font-semibold text-on-primary">
                  <Check className="size-3" strokeWidth={3} aria-hidden /> {c}
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.followUp && (
          <p className="rounded-2xl bg-surface-2 p-4 text-[1.0625rem] font-medium">
            <span className="label mb-1 block">Try this next</span>
            {result.followUp}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {gaps > 0 && (
            <Button
              size="lg"
              onClick={() => {
                setResult(null);
                setText("");
                setRound((r) => r + 1);
              }}
            >
              Explain it again
            </Button>
          )}
          <ButtonLink href={`/nb/${nbId}/study`} variant={gaps > 0 ? "secondary" : "primary"}>
            Done
          </ButtonLink>
          <ButtonLink href={`/nb/${nbId}/ask?q=${encodeURIComponent(result.missing[0] ? `Explain ${result.missing[0].idea} to me` : `Quiz me on ${map.title}`)}`} variant="ghost">
            Talk it through
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <SessionBar back={`/nb/${nbId}/study`} title={`Explain it back${round > 1 ? ` · attempt ${round}` : ""}`} />
      <header className="space-y-2">
        <Label>Teach it from memory</Label>
        <h1 className="text-3xl">{map.title}</h1>
        <p className="text-text-2">No peeking. Say what each idea is and how they connect.</p>
      </header>
      <AnswerField value={text} onChange={setText} rows={6} autoFocus disabled={busy} label="Your explanation" placeholder="Start with the big idea, then walk through it step by step." />
      {error && (
        <p role="alert" className="ui rounded-xl border-[1.5px] border-dashed border-ink p-3 text-[0.875rem]">
          {error}
        </p>
      )}
      <Button size="lg" onClick={() => void submit()} disabled={busy || !text.trim()} className="w-full">
        {busy ? <Spinner /> : null} Find my gaps
      </Button>
      <div className="ui flex items-center justify-between text-[0.8125rem] text-text-2">
        <span className="tabular-nums">{words} words</span>
        <button type="button" className="h-10 rounded-full border-[1.5px] border-ink/30 px-4 font-semibold hover:border-ink hover:text-text" onClick={() => setShowDiagram((v) => !v)} aria-expanded={showDiagram}>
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
