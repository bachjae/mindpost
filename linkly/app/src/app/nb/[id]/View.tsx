"use client";
// Notes: the notebook's first page. The study guide Linkly wrote (an overview, sections, key terms, questions),
// with ways to practise it beside it. What came in originally is kept underneath, and more can be added by typing or talking.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ListChecks, Plus, RefreshCw, Share2, Square, Trash2, Volume2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { GuideView, sectionId } from "@/components/notes/GuideView";
import { ShareDialog } from "@/components/ShareDialog";
import { StudyPanel } from "@/components/StudyPanel";
import { AnswerField } from "@/components/study/AnswerField";
import { useToast } from "@/components/Toast";
import { Button, Spinner } from "@/components/ui";
import { extractAll, guideFor } from "@/lib/ai/client";
import { APP_BUILD } from "@/lib/api";
import { detectSource } from "@/lib/import/detect";
import { addStudyCards, mapsFromExtract, sourceInfo } from "@/lib/notebook";
import { useRouteParams } from "@/lib/route-params";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cardsFromGuide, guideSource, guideText, mergeGuides, parseGuide } from "@/lib/studyGuide";
import type { Notebook, Pending } from "@/lib/types";
import { speak, stopSpeaking } from "@/lib/voice/speak";

const KIND: Record<string, string> = { text: "Typed", pdf: "PDF", slides: "Slides", speech: "Recorded", audio: "Recording", image: "Photo", quizlet: "Quizlet", anki: "Anki", share: "Shared", topic: "Topic" };

const roundBtn = "flex size-10 items-center justify-center rounded-pill bg-surface text-text shadow-[var(--shadow)] hover:bg-surface-2";

/** Jobs to queue after new notes are written, without doubling up ones already waiting. */
/** The written study guide, parsed once per text. */
function useGuide(text?: string) {
  return useMemo(() => (text ? parseGuide(text) : null), [text]);
}

function queue(nb: Notebook, jobs: Pending[]): Pending[] {
  return [...new Set([...(nb.pending ?? []), ...jobs])];
}

export default function NotebookPage() {
  const { id } = useRouteParams();
  const router = useRouter();
  const toast = useToast();
  const { getNotebook, updateNotebook, deleteNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const [add, setAdd] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<"add" | "write" | null>(null);
  const [part, setPart] = useState("");
  const [share, setShare] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reading, setReading] = useState(false);
  const readRun = useRef(0);
  const guide = useGuide(nb?.guide);

  useEffect(() => () => stopSpeaking(), []);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const progress = (done: number, total: number) => setPart(total > 1 ? `part ${Math.min(done + 1, total)} of ${total}` : "");

  /** Write (or rewrite) the study guide from what the notebook holds. */
  const write = async () => {
    setBusy("write");
    try {
      const src = nb.notes.trim();
      const out = await guideFor(src, detectSource(src).kind === "transcript" ? "transcript" : "notes", nb.title, progress);
      updateNotebook(nb.id, (cur) => ({ ...addStudyCards({ ...cur, guide: out.guide, subject: cur.subject || out.subject || undefined }, cardsFromGuide(out.guide)), pending: queue(cur, cur.quiz?.length ? [] : ["quiz"]) }));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't write the notes. Try again.", "bad");
    } finally {
      setBusy(null);
      setPart("");
    }
  };

  /** More notes, typed or spoken: written up and joined to the guide, with their own cards. */
  const addNotes = async () => {
    const t = add.trim();
    if (!t) return;
    setBusy("add");
    let more = "";
    try {
      if (t.length >= 40) more = (await guideFor(t, detectSource(t).kind === "transcript" ? "transcript" : "notes", nb.title, progress)).guide;
    } catch {
      /* the text is still saved; it just isn't written up */
    }
    updateNotebook(nb.id, (cur) => {
      const next: Notebook = {
        ...cur,
        notes: `${cur.notes.trim()}\n\n${t}`,
        sources: [...cur.sources, sourceInfo("text", `Added ${new Date().toLocaleDateString()}`, t)],
        guide: more ? (cur.guide ? mergeGuides([cur.guide, more]) : more) : cur.guide,
      };
      return more ? { ...addStudyCards(next, cardsFromGuide(more)), pending: queue(cur, ["quiz"]) } : next;
    });
    // The new part gets its own diagrams, drawn in the background.
    if (more) {
      void extractAll(guideSource(more), nb.title)
        .then((out) => {
          const maps = mapsFromExtract(out).filter((m) => m.concepts.length >= 2);
          if (maps.length) updateNotebook(nb.id, (cur) => ({ ...cur, maps: [...cur.maps, ...maps] }));
        })
        .catch(() => {});
    }
    setAdd("");
    setAdding(false);
    setBusy(null);
    setPart("");
    toast(more ? "Added and written into your notes." : "Added to your notes.", "good");
  };

  /** Read the notes aloud, a section at a time. */
  const listen = async () => {
    if (reading) {
      readRun.current++;
      stopSpeaking();
      setReading(false);
      return;
    }
    if (!guide) return;
    const run = ++readRun.current;
    setReading(true);
    const chunks = [guide.short, ...guide.sections.map((s) => `${s.heading}. ${guideText(s.body)}`)].filter((c) => c.trim());
    for (const c of chunks) {
      if (readRun.current !== run) return;
      await speak(c).catch(() => {});
    }
    if (readRun.current === run) setReading(false);
  };

  const actions = (
    <>
      {!APP_BUILD && (
        <button type="button" aria-label="Share" title="Share" className={roundBtn} onClick={() => setShare(true)}>
          <Share2 className="size-5" strokeWidth={1.5} aria-hidden />
        </button>
      )}
      <button type="button" aria-label="Delete notebook" title="Delete notebook" className={roundBtn} onClick={() => setConfirmDelete(true)}>
        <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
      </button>
    </>
  );

  return (
    <AppShell>
      <NotebookHeader nb={nb} aside={actions} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-8">
        {/* Beside the notes on wide screens, above them on phones: what to do with them. */}
        <aside className="space-y-3 lg:sticky lg:top-8 lg:order-2">
          <StudyPanel nb={nb} />
          {guide && (
            <button type="button" onClick={() => void listen()} aria-pressed={reading} className="ui btn-soft flex h-11 w-full items-center justify-center gap-2 rounded-pill text-[0.875rem] font-semibold">
              {reading ? <Square className="size-3.5 fill-current" aria-hidden /> : <Volume2 className="size-[1.125rem]" strokeWidth={2} aria-hidden />}
              {reading ? "Stop reading" : "Listen to these notes"}
            </button>
          )}
          {guide && guide.sections.filter((s) => s.heading).length > 1 && (
            <nav aria-label="In these notes" className="sheet hidden p-4 lg:block">
              <p className="ui mb-2 flex items-center gap-2 text-[0.8125rem] font-semibold text-text-2">
                <ListChecks className="size-4" aria-hidden /> In these notes
              </p>
              <ol className="ui space-y-0.5 text-[0.875rem]">
                {guide.sections.map((s, i) =>
                  s.heading ? (
                    <li key={i}>
                      <a href={`#${sectionId(i)}`} className="block rounded-xl px-2.5 py-1.5 leading-snug text-text-2 hover:bg-surface-2 hover:text-text">
                        {s.heading}
                      </a>
                    </li>
                  ) : null,
                )}
                {guide.terms.length > 0 && (
                  <li>
                    <a href="#key-terms" className="block rounded-xl px-2.5 py-1.5 leading-snug text-text-2 hover:bg-surface-2 hover:text-text">
                      Key terms ({guide.terms.length})
                    </a>
                  </li>
                )}
                {guide.checks.length > 0 && (
                  <li>
                    <a href="#check-yourself" className="block rounded-xl px-2.5 py-1.5 leading-snug text-text-2 hover:bg-surface-2 hover:text-text">
                      Check yourself ({guide.checks.length})
                    </a>
                  </li>
                )}
              </ol>
            </nav>
          )}
        </aside>

        <div className="min-w-0 max-w-[46rem] space-y-4 lg:order-1">
          {guide ? (
            <GuideView guide={guide} />
          ) : (
            <section className="sheet space-y-3 p-5 sm:p-6">
              <h2 className="text-[1.25rem] leading-tight">Turn these into study notes</h2>
              <p className="text-text-2">Linkly rewrites what&apos;s here as clear notes with headings, key terms and questions to check yourself. The original stays underneath.</p>
              <Button onClick={() => void write()} disabled={busy !== null || nb.notes.trim().length < 20} className="w-full sm:w-auto">
                {busy === "write" ? <Spinner /> : null} {busy === "write" ? `Writing${part ? `, ${part}` : ""}…` : "Write my study notes"}
              </Button>
            </section>
          )}

          <section aria-labelledby="add-h" className={adding ? "sheet p-4 sm:p-5" : ""}>
            {adding ? (
              <>
                <h2 id="add-h" className="font-sans text-lg font-semibold leading-tight">
                  Add to these notes
                </h2>
                <p className="ui mt-0.5 text-[0.8125rem] text-text-2">Type or talk. It gets written up and joins the notes above.</p>
                <AnswerField value={add} onChange={setAdd} rows={3} disabled={busy === "add"} label="More notes" placeholder="What else was covered?" className="mt-3" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => void addNotes()} disabled={busy !== null || !add.trim()}>
                    {busy === "add" ? <Spinner /> : null} {busy === "add" ? `Writing it up${part ? `, ${part}` : ""}…` : "Add to notebook"}
                  </Button>
                  <Button variant="ghost" onClick={() => setAdding(false)} disabled={busy !== null}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <div className="ui flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setAdding(true)} className="btn-soft flex h-10 items-center gap-2 rounded-pill px-4 text-[0.9375rem] font-medium">
                  <Plus className="size-[1.125rem]" strokeWidth={2} aria-hidden /> <span id="add-h">Add more notes</span>
                </button>
                {guide && (
                  <button type="button" onClick={() => void write()} disabled={busy !== null} className="flex h-10 items-center gap-2 rounded-pill px-4 text-[0.9375rem] font-medium text-text-2 hover:bg-surface-2 hover:text-text disabled:opacity-50">
                    {busy === "write" ? <Spinner className="size-4" /> : <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />} {busy === "write" ? `Rewriting${part ? `, ${part}` : ""}…` : "Rewrite notes"}
                  </button>
                )}
              </div>
            )}
          </section>

          {nb.notes.trim() && nb.notes.trim() !== nb.guide?.trim() && (
            <details className="sheet group p-5 sm:p-6" open={!guide}>
              <summary className="ui flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.25rem] font-medium leading-tight">What you brought in</span>
                  <span className="mt-0.5 block text-[0.8125rem] text-text-2">
                    {nb.notes.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words
                    {nb.sources.length ? ` · ${[...new Set(nb.sources.map((s) => KIND[s.kind] ?? "Source"))].join(", ")}` : ""}
                  </span>
                </span>
                <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="read mt-4 whitespace-pre-wrap text-[1rem] text-text-2">{nb.notes.trim()}</div>
            </details>
          )}
        </div>
      </div>

      <ShareDialog notebookId={nb.id} open={share} onClose={() => setShare(false)} />
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this notebook?">
        <p className="text-text-2">This removes its notes, cards, diagrams and all study progress. It can&apos;t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await deleteNotebook(nb.id);
              router.push("/home");
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}
