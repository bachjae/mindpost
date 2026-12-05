"use client";
// Notes: one page to read, with the ways to study it beside it and everything else out of the way.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Square } from "lucide-react";
import { MoreMenu } from "@/components/MoreMenu";
import { Trash } from "@phosphor-icons/react";
import { hueFor } from "@/components/Art3D";
import { AppShell } from "@/components/AppShell";
import { Icon3D } from "@/components/Icon3D";
import { Modal } from "@/components/Modal";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { GuideOutline, GuideView } from "@/components/notes/GuideView";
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
      {!APP_BUILD && (
        <button
          type="button"
          className="press flex h-10 items-center rounded-full px-4 text-[0.9375rem] font-medium text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text"
          onClick={() => setShare(true)}
        >
          Share
        </button>
      )}
      <MoreMenu label="More actions" items={[{ label: "Delete notebook", danger: true, icon: <Trash className="size-4.5" aria-hidden />, onSelect: () => setConfirmDelete(true) }]} />
    </>
  );

  const addButton = (
    <button type="button" onClick={() => setAdding(true)} className="h-10 text-[0.9375rem] font-medium text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
      Add more notes
    </button>
  );

  const wordCount = nb.notes.trim().split(/\s+/).filter(Boolean).length;
  const sourceLabels = [...new Set(nb.sources.map((s) => KIND[s.kind] ?? "Source"))];

  return (
    <AppShell>
      <NotebookHeader nb={nb} aside={actions} />

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_13.5rem] lg:items-start lg:gap-8">
        <aside className="min-w-0 lg:sticky lg:top-8 lg:order-2">
          <StudyPanel nb={nb} />
          {guide && <GuideOutline guide={guide} className="mt-5 hidden lg:block" />}
        </aside>

        <div className="min-w-0 lg:order-1">
          {guide ? (
            <GuideView
              guide={guide}
              hue={hueFor(nb)}
              title={nb.title}
              corner={
                <button
                  type="button"
                  aria-label={reading ? "Stop reading" : "Listen to these notes"}
                  title={reading ? "Stop reading" : "Listen"}
                  aria-pressed={reading}
                  onClick={() => void listen()}
                  className="flex size-11 items-center justify-center rounded-full bg-surface shadow-[var(--shadow)] transition-transform hover:scale-105"
                >
                  {reading ? <Square className="size-4 fill-current" aria-hidden /> : <Icon3D name="speaker" className="size-7" />}
                </button>
              }
            />
          ) : (
            <section className="lens rounded-[1.5rem] p-3 max-sm:[--d:9rem]! sm:rounded-[1.75rem] sm:px-7 sm:py-6 tiny:py-4" data-hue={hueFor(nb)}>
              <h2 className="serif text-[1.75rem] max-sm:sr-only">Turn these into study notes</h2>
              <p className="mt-1 text-text-2 max-sm:hidden tiny:hidden">Clear headings and key terms. Your own words stay below.</p>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-0 sm:mt-4 sm:justify-start sm:gap-x-5">
                <Button onClick={() => void write()} disabled={busy !== null || nb.notes.trim().length < 20} className="h-11 flex-1 rounded-full px-2.5! sm:flex-none sm:px-6!">
                  {busy === "write" ? <Spinner /> : null}
                  {busy === "write" ? `Writing${part ? `, ${part}` : ""}…` : "Write my study notes"}
                </Button>
                {!adding && addButton}
              </div>
            </section>
          )}

          {adding && (
            <section aria-labelledby="add-h" className="lens quiet mt-3.5 rounded-[1.5rem] p-5 sm:px-7 sm:py-6">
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
          )}

          {guide && !adding && (
            <div className="mt-3.5 flex flex-wrap gap-x-6 px-1 sm:px-2">
              {addButton}
              <button
                type="button"
                onClick={() => void write()}
                disabled={busy !== null}
                className="inline-flex h-10 items-center gap-2 text-[0.9375rem] text-text-2 hover:text-text disabled:opacity-60"
              >
                {busy === "write" && <Spinner className="size-3.5" />}
                {busy === "write" ? `Rewriting${part ? `, ${part}` : ""}…` : "Rewrite notes"}
              </button>
            </div>
          )}

          {nb.notes.trim() && nb.notes.trim() !== nb.guide?.trim() && (
            <details className={cn("lens quiet group rounded-[1.5rem]", guide ? "mt-2" : "mt-3.5")} open={!guide}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-5 py-2 sm:px-7 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 items-baseline gap-3">
                  <span className="shrink-0 font-medium">What you brought in</span>
                  <span className="truncate text-[0.875rem] text-muted">
                    {sourceLabels.length > 0 && <span className="max-[24rem]:hidden">{`${sourceLabels.join(" \u00b7 ")} \u00b7 `}</span>}
                    {wordCount.toLocaleString()} words
                  </span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="whitespace-pre-wrap px-5 pb-5 text-[0.9375rem] leading-[1.55] text-text-2 [overflow-wrap:anywhere] sm:px-7 sm:pb-6 tiny:pb-3 tiny:leading-[1.4]">{nb.notes.trim()}</div>
            </details>
          )}
        </div>
      </div>

      <ShareDialog notebookId={nb.id} open={share} onClose={() => setShare(false)} />
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this notebook?">
        <p className="text-[0.9375rem] text-text-2">This removes its notes, cards, diagrams and all study progress. It can&apos;t be undone.</p>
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
