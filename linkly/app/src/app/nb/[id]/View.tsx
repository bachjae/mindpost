"use client";
// Notes: one page to read, with the ways to study it beside it and everything else out of the way.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Headphones, Share2, Square, Trash2 } from "lucide-react";
import { hueFor } from "@/components/Art3D";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { NotebookHeader, NotebookMissing, quietButton } from "@/components/NotebookHeader";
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
  youtube: "YouTube",
};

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
  const { getNotebook, updateNotebook, deleteNotebook, profile, ready } = useLinkly();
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
      const out = await guideFor(src, detectSource(src).kind === "transcript" ? "transcript" : "notes", nb.title, progress, profile.level);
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
      if (t.length >= 40) more = (await guideFor(t, detectSource(t).kind === "transcript" ? "transcript" : "notes", nb.title, progress, profile.level)).guide;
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
      {guide && (
        <button type="button" aria-label={reading ? "Stop reading" : "Listen to these notes"} title={reading ? "Stop reading" : "Listen"} aria-pressed={reading} className={quietButton} onClick={() => void listen()}>
          {reading ? <Square className="size-4 fill-current" aria-hidden /> : <Headphones className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />}
        </button>
      )}
      {!APP_BUILD && (
        <button type="button" aria-label="Share" title="Share" className={quietButton} onClick={() => setShare(true)}>
          <Share2 className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
        </button>
      )}
      <button type="button" aria-label="Delete notebook" title="Delete notebook" className={cn(quietButton, "hover:text-bad")} onClick={() => setConfirmDelete(true)}>
        <Trash2 className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
      </button>
    </>
  );

  const wordCount = nb.notes.trim().split(/\s+/).filter(Boolean).length;
  const sourceLabels = [...new Set(nb.sources.map((s) => KIND[s.kind] ?? "Source"))];

  return (
    <AppShell>
      <NotebookHeader nb={nb} aside={actions} />

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_12.5rem] lg:items-start lg:gap-12">
        <aside className="lg:sticky lg:top-8 lg:order-2">
          <StudyPanel nb={nb} />
          {guide && guide.sections.filter((s) => s.heading).length > 2 && (
            <nav aria-label="In these notes" className="mt-6 hidden border-t border-border px-3 pt-6 lg:block">
              <ol className="space-y-2 text-[0.875rem]">
                {guide.sections.map((s, i) =>
                  s.heading ? (
                    <li key={i}>
                      <a href={`#${sectionId(i)}`} className="line-clamp-2 leading-snug text-text-2 transition-colors hover:text-text">
                        {s.heading}
                      </a>
                    </li>
                  ) : null,
                )}
              </ol>
            </nav>
          )}
        </aside>

        <div className="min-w-0 lg:order-1">
          {guide ? (
            <GuideView guide={guide} hue={hueFor(nb)} />
          ) : (
            <section className="lens rounded-[1.75rem] p-6 sm:p-10" data-hue={hueFor(nb)}>
              <h2 className="serif text-[1.75rem]">Turn these into study notes</h2>
              <p className="mb-5 mt-2 max-w-lg text-text-2">Rewritten with clear headings and key terms. Your original text is kept below.</p>
              <Button
                onClick={() => void write()}
                disabled={busy !== null || nb.notes.trim().length < 20}
                className="h-12 w-full rounded-full px-7 sm:w-auto"
              >
                {busy === "write" ? <Spinner /> : null}{" "}
                {busy === "write" ? `Writing${part ? `, ${part}` : ""}…` : "Write my study notes"}
              </Button>
            </section>
          )}

          {adding ? (
            <section aria-labelledby="add-h" className="mt-8">
              <h2 id="add-h" className="text-[1.0625rem]">
                Add to these notes
              </h2>
              <AnswerField value={add} onChange={setAdd} rows={3} disabled={busy === "add"} label="More notes" placeholder="What else was covered?" className="mt-3" />
              <div className="mt-3.5 flex flex-wrap gap-2">
                <Button onClick={() => void addNotes()} disabled={busy !== null || !add.trim()} className="rounded-full px-6">
                  {busy === "add" ? <Spinner /> : null} {busy === "add" ? `Writing it up${part ? `, ${part}` : ""}…` : "Add to notebook"}
                </Button>
                <Button variant="ghost" onClick={() => setAdding(false)} disabled={busy !== null} className="rounded-full">
                  Cancel
                </Button>
              </div>
            </section>
          ) : (
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 px-1 text-[0.9375rem]">
              <button type="button" onClick={() => setAdding(true)} className="h-9 font-medium text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
                Add more notes
              </button>
              {guide && (
                <button type="button" onClick={() => void write()} disabled={busy !== null} className="inline-flex h-9 items-center gap-2 text-text-2 hover:text-text disabled:opacity-60">
                  {busy === "write" && <Spinner className="size-3.5" />}
                  {busy === "write" ? `Rewriting${part ? `, ${part}` : ""}…` : "Rewrite notes"}
                </button>
              )}
            </div>
          )}

          {nb.notes.trim() && nb.notes.trim() !== nb.guide?.trim() && (
            <details className="group mt-6 border-t border-border px-1" open={!guide}>
              <summary className="flex cursor-pointer list-none items-center gap-3 py-5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">What you brought in</span>
                  <span className="ml-3 text-[0.875rem] text-muted">{[...sourceLabels, `${wordCount.toLocaleString()} words`].join(" \u00b7 ")}</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="whitespace-pre-wrap pb-6 text-[0.9375rem] leading-relaxed text-text-2 [overflow-wrap:anywhere]">{nb.notes.trim()}</div>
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
