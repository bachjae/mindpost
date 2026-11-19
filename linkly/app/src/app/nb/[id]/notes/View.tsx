"use client";
import { APP_BUILD } from "@/lib/api";
import { useRouteParams } from "@/lib/route-params";
// Notes: the source text, readable like a page. Add to it by typing or talking; new topics are drawn from what you add.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { ShareDialog } from "@/components/ShareDialog";
import { AnswerField } from "@/components/study/AnswerField";
import { useToast } from "@/components/Toast";
import { Mic, Share2, Sparkles, Trash2 } from "lucide-react";
import { Button, IconTile, Spinner } from "@/components/ui";
import { callAi, extractAll } from "@/lib/ai/client";
import { mapsFromExtract, sourceInfo } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";

const KIND: Record<string, string> = { text: "Typed", pdf: "PDF", slides: "Slides", speech: "Dictated", image: "Photo", quizlet: "Quizlet", anki: "Anki", share: "Shared", topic: "AI" };

export default function NotesPage() {
  const { id } = useRouteParams();
  const router = useRouter();
  const toast = useToast();
  const { getNotebook, updateNotebook, deleteNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const [add, setAdd] = useState("");
  const [busy, setBusy] = useState<"add" | "summary" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!nb) return <AppShell>{ready ? <NotebookMissing /> : null}</AppShell>;

  const addNotes = async () => {
    const t = add.trim();
    if (!t) return;
    setBusy("add");
    setError(null);
    let maps: ReturnType<typeof mapsFromExtract> = [];
    try {
      // Enough to find ideas in? Draw them as new topics.
      if (t.length >= 80) maps = mapsFromExtract(await extractAll(t, nb.title)).filter((m) => m.concepts.length >= 2);
    } catch {
      /* the text is still saved; it just isn't drawn */
    }
    updateNotebook(nb.id, (cur) => ({
      ...cur,
      notes: `${cur.notes.trim()}\n\n${t}`,
      sources: [...cur.sources, sourceInfo("speech", `Added ${new Date().toLocaleDateString()}`, t)],
      maps: [...cur.maps, ...maps],
    }));
    setAdd("");
    setBusy(null);
    toast(maps.length ? `Added, with ${maps.length} new ${maps.length === 1 ? "topic" : "topics"} drawn.` : "Added to your notes.", "good");
  };

  const summarise = async () => {
    setBusy("summary");
    setError(null);
    try {
      const out = await callAi("summary", { notes: nb.notes.slice(0, 60_000), title: nb.title });
      updateNotebook(nb.id, (cur) => ({ ...cur, summary: { studentText: cur.summary?.studentText ?? "", ...cur.summary, aiSummary: out.summary } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't write the key points. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const points = (nb.summary?.aiSummary ?? "").split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <AppShell>
      <NotebookHeader
        nb={nb}
        aside={
          <div className="flex shrink-0 gap-2">
            {!APP_BUILD && (
            <button type="button" aria-label="Share" title="Share" className="flex size-12 items-center justify-center rounded-full bg-surface text-text hover:bg-surface-2" onClick={() => setShare(true)}>
              <Share2 className="size-5" strokeWidth={1.5} aria-hidden />
            </button>
            )}
            <button type="button" aria-label="Delete notebook" title="Delete notebook" className="flex size-12 items-center justify-center rounded-full bg-surface text-text hover:bg-surface-2" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        }
      />
      <div className="space-y-4">
        <section aria-labelledby="add-h" className="sheet p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <IconTile ink>
              <Mic strokeWidth={1.75} />
            </IconTile>
            <div>
              <h2 id="add-h" className="font-sans text-lg font-bold leading-tight">
                Add notes
              </h2>
              <p className="ui text-[0.8125rem] text-text-2">Talk or type. New topics get drawn.</p>
            </div>
          </div>
          <AnswerField value={add} onChange={setAdd} rows={2} disabled={busy === "add"} label="More notes" placeholder="Say what you remember…" className="mt-3" />
          {add.trim() && (
            <Button onClick={() => void addNotes()} disabled={busy !== null} className="mt-3 w-full sm:w-auto">
              {busy === "add" ? <Spinner /> : null} Add to notebook
            </Button>
          )}
        </section>

        <section aria-labelledby="key-h" className="sheet p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <IconTile>
              <Sparkles strokeWidth={1.75} />
            </IconTile>
            <h2 id="key-h" className="min-w-0 flex-1 font-sans text-lg font-bold leading-tight">
              Key points
            </h2>
            <Button variant="secondary" size="sm" onClick={() => void summarise()} disabled={busy !== null}>
              {busy === "summary" ? <Spinner /> : null} {points.length ? "Rewrite" : "Write key points"}
            </Button>
          </div>
          {points.length > 0 && (
            <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
              {points.map((p, i) =>
                p.toLowerCase().startsWith("big idea:") ? (
                  <li key={i} className="rounded-2xl bg-ink p-4 font-medium text-on-primary">
                    {p}
                  </li>
                ) : (
                  <li key={i} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-ink" />
                    <span>{p.replace(/^[-*•]\s*/, "")}</span>
                  </li>
                ),
              )}
            </ul>
          )}
        </section>

        {error && (
          <p role="alert" className="ui rounded-xl border border-dashed border-ink p-3 text-[0.875rem]">
            {error}
          </p>
        )}

        <section aria-labelledby="notes-h" className="sheet p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="notes-h" className="text-2xl">
              Your notes
            </h2>
            <span className="ui text-[0.75rem] text-text-2">{nb.notes.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words</span>
          </div>
          <ul className="ui mt-2 flex flex-wrap gap-1.5">
            {nb.sources.map((s) => (
              <li key={s.id} className="rounded-full border border-border-strong px-2 py-0.5 text-[0.6875rem] font-medium text-text-2">
                {/* "Typed notes", not "Typed: Typed notes": skip the kind when the name already says it. */}
                {s.name.toLowerCase().startsWith((KIND[s.kind] ?? "").toLowerCase()) ? s.name : `${KIND[s.kind] ?? "Source"}: ${s.name}`}
              </li>
            ))}
          </ul>
          <div className="read mt-4 whitespace-pre-wrap text-[1.0625rem]">{nb.notes.trim() || <span className="text-muted">No text in this notebook.</span>}</div>
        </section>
      </div>

      <ShareDialog notebookId={nb.id} open={share} onClose={() => setShare(false)} />
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this notebook?">
        <p className="text-text-2">This removes its notes, diagrams and all study progress. It can&apos;t be undone.</p>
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
