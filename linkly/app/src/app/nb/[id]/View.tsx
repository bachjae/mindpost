"use client";
// Notes: the notebook's primary reading workspace. Structured study guide with sticky desktop StudyPanel & TOC rail,
// audio reader, inline note appending, and collapsible original source archive underneath.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, FileText, ListChecks, Plus, RefreshCw, Share2, Sparkles, Square, Trash2, Volume2 } from "lucide-react";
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
import { cn } from "@/lib/util";
import { speak, stopSpeaking } from "@/lib/voice/speak";

const KIND: Record<string, string> = {
  text: "Typed",
  pdf: "PDF",
  slides: "Slides",
  speech: "Recorded",
  audio: "Recording",
  image: "Photo",
  quizlet: "Quizlet",
  anki: "Anki",
  share: "Shared",
  topic: "Topic",
};

const iconActionBtn =
  "flex size-9 items-center justify-center rounded-lg border border-border bg-surface text-text-2 transition-colors hover:bg-surface-2 hover:text-text";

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
      updateNotebook(nb.id, (cur) => ({
        ...addStudyCards({ ...cur, guide: out.guide, subject: cur.subject || out.subject || undefined }, cardsFromGuide(out.guide)),
        pending: queue(cur, cur.quiz?.length ? [] : ["quiz"]),
      }));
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
        <button type="button" aria-label="Share" title="Share" className={iconActionBtn} onClick={() => setShare(true)}>
          <Share2 className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      )}
      <button
        type="button"
        aria-label="Delete notebook"
        title="Delete notebook"
        className={cn(iconActionBtn, "hover:border-bad/40 hover:bg-bad-soft hover:text-bad")}
        onClick={() => setConfirmDelete(true)}
      >
        <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
      </button>
    </>
  );

  const wordCount = nb.notes.trim().split(/\s+/).filter(Boolean).length;
  const sourceLabels = [...new Set(nb.sources.map((s) => KIND[s.kind] ?? "Source"))];

  return (
    <AppShell>
      <NotebookHeader nb={nb} aside={actions} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19.5rem] lg:items-start lg:gap-7">
        {/* Sticky desktop rail (above notes on mobile) */}
        <aside className="space-y-3 lg:sticky lg:top-6 lg:order-2">
          <StudyPanel nb={nb} />

          {guide && (
            <button
              type="button"
              onClick={() => void listen()}
              aria-pressed={reading}
              className={cn(
                "ui flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-[0.8125rem] font-semibold transition-all active:scale-[0.99]",
                reading
                  ? "border-[var(--accent,var(--ink))] bg-[var(--accent-soft,var(--surface-2))] text-[var(--accent-text,var(--text))]"
                  : "border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text",
              )}
            >
              {reading ? (
                <Square className="size-3.5 fill-current" aria-hidden />
              ) : (
                <Volume2 className="size-4" strokeWidth={2} aria-hidden />
              )}
              {reading ? "Stop reading" : "Listen to these notes"}
            </button>
          )}

          {guide && guide.sections.filter((s) => s.heading).length > 1 && (
            <nav aria-label="In these notes" className="sheet hidden p-3.5 lg:block">
              <p className="ui mb-2 flex items-center gap-2 px-2 text-[0.75rem] font-semibold tracking-[0.06em] text-muted uppercase">
                <ListChecks className="size-3.5" aria-hidden /> In these notes
              </p>
              <ol className="ui space-y-0.5 text-[0.8125rem]">
                {guide.sections.map((s, i) =>
                  s.heading ? (
                    <li key={i}>
                      <a
                        href={`#${sectionId(i)}`}
                        className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 leading-snug text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
                      >
                        <span aria-hidden className="mono text-[0.6875rem] text-muted group-hover:text-text-2">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{s.heading}</span>
                      </a>
                    </li>
                  ) : null,
                )}
                {guide.terms.length > 0 && (
                  <li className="mt-1 border-t border-border/70 pt-1">
                    <a
                      href="#key-terms"
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 leading-snug text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
                    >
                      <span>Key terms</span>
                      <span className="mono rounded bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-muted">
                        {guide.terms.length}
                      </span>
                    </a>
                  </li>
                )}
                {guide.checks.length > 0 && (
                  <li>
                    <a
                      href="#check-yourself"
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 leading-snug text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
                    >
                      <span>Check yourself</span>
                      <span className="mono rounded bg-surface-2 px-1.5 py-0.5 text-[0.6875rem] text-muted">
                        {guide.checks.length}
                      </span>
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
            <section className="card-hue space-y-3.5 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-[var(--accent-text,var(--text))]">
                <Sparkles className="size-4" strokeWidth={2} aria-hidden />
                <span className="ui text-[0.75rem] font-semibold tracking-[0.06em] uppercase">AI Study Synthesis</span>
              </div>
              <h2 className="text-[1.25rem] font-bold tracking-[-0.02em]">Turn these into study notes</h2>
              <p className="text-[0.9375rem] leading-relaxed text-text-2">
                Linkly rewrites what&apos;s here as structured notes with numbered headings, highlighted key terms and self-check questions. Your original text stays preserved below.
              </p>
              <Button
                onClick={() => void write()}
                disabled={busy !== null || nb.notes.trim().length < 20}
                className="btn-accent w-full sm:w-auto"
              >
                {busy === "write" ? <Spinner /> : null}{" "}
                {busy === "write" ? `Writing${part ? `, ${part}` : ""}…` : "Write my study notes"}
              </Button>
            </section>
          )}

          <section aria-labelledby="add-h" className={adding ? "sheet p-5 sm:p-6" : ""}>
            {adding ? (
              <>
                <h2 id="add-h" className="font-sans text-[1.0625rem] font-bold tracking-[-0.015em]">
                  Add to these notes
                </h2>
                <p className="ui mt-0.5 text-[0.8125rem] text-text-2">
                  Type or dictate new material. Linkly synthesizes and merges it into the study guide above.
                </p>
                <AnswerField
                  value={add}
                  onChange={setAdd}
                  rows={3}
                  disabled={busy === "add"}
                  label="More notes"
                  placeholder="What else was covered?"
                  className="mt-3"
                />
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <Button onClick={() => void addNotes()} disabled={busy !== null || !add.trim()} className="btn-accent">
                    {busy === "add" ? <Spinner /> : null}{" "}
                    {busy === "add" ? `Writing it up${part ? `, ${part}` : ""}…` : "Add to notebook"}
                  </Button>
                  <Button variant="ghost" onClick={() => setAdding(false)} disabled={busy !== null}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <div className="ui flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[0.8125rem] font-semibold text-text transition-colors hover:border-border-strong hover:bg-surface-2"
                >
                  <Plus className="size-4 text-[var(--accent-text,currentColor)]" strokeWidth={2} aria-hidden />{" "}
                  <span id="add-h">Add more notes</span>
                </button>
                {guide && (
                  <button
                    type="button"
                    onClick={() => void write()}
                    disabled={busy !== null}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-transparent px-3.5 text-[0.8125rem] font-medium text-text-2 transition-colors hover:border-border hover:bg-surface hover:text-text disabled:opacity-50"
                  >
                    {busy === "write" ? (
                      <Spinner className="size-3.5" />
                    ) : (
                      <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden />
                    )}{" "}
                    {busy === "write" ? `Rewriting${part ? `, ${part}` : ""}…` : "Rewrite notes"}
                  </button>
                )}
              </div>
            )}
          </section>

          {nb.notes.trim() && nb.notes.trim() !== nb.guide?.trim() && (
            <details className="sheet group overflow-hidden" open={!guide}>
              <summary className="ui flex cursor-pointer list-none items-center gap-3 p-4 transition-colors hover:bg-surface-2/40 sm:px-6 sm:py-4 [&::-webkit-details-marker]:hidden">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-2">
                  <FileText className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1rem] font-semibold tracking-[-0.015em] text-text">
                    What you brought in
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.75rem] text-muted">
                    <span className="mono">{wordCount.toLocaleString()} words</span>
                    {sourceLabels.length > 0 && <span>· {sourceLabels.join(", ")}</span>}
                  </span>
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="border-t border-border bg-surface-2/25 p-5 sm:p-6">
                <div className="read whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-text-2">
                  {nb.notes.trim()}
                </div>
              </div>
            </details>
          )}
        </div>
      </div>

      <ShareDialog notebookId={nb.id} open={share} onClose={() => setShare(false)} />
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this notebook?">
        <p className="text-[0.9375rem] text-text-2">
          This removes its notes, cards, diagrams and all study progress. It can&apos;t be undone.
        </p>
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
