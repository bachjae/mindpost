"use client";
// Notes: the source text, readable like a page. Add to it by typing or talking; new topics are drawn from what you add.
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Modal } from "@/components/Modal";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { ShareDialog } from "@/components/ShareDialog";
import { AnswerField } from "@/components/study/AnswerField";
import { useToast } from "@/components/Toast";
import { Button, Section, Spinner } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { mapsFromExtract, MAX_NOTES_CHARS, sourceInfo } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";

const KIND: Record<string, string> = { text: "Typed", pdf: "PDF", slides: "Slides", speech: "Dictated", image: "Photo", quizlet: "Quizlet", anki: "Anki", share: "Shared" };

export default function NotesPage() {
  const { id } = useParams<{ id: string }>();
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
      if (t.length >= 80) maps = mapsFromExtract(await callAi("extract", { notes: t.slice(0, 60_000), title: nb.title })).filter((m) => m.concepts.length >= 2);
    } catch {
      /* the text is still saved; it just isn't drawn */
    }
    updateNotebook(nb.id, (cur) => ({
      ...cur,
      notes: `${cur.notes.trim()}\n\n${t}`.slice(0, MAX_NOTES_CHARS),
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
          <div className="ui flex gap-5 text-[0.8125rem] text-text-2">
            <button type="button" className="link hover:text-text" onClick={() => setShare(true)}>
              Share
            </button>
            <button type="button" className="link hover:text-text" onClick={() => setConfirmDelete(true)}>
              Delete notebook
            </button>
          </div>
        }
      />
      <div className="prose-page space-y-12">
        <Section label="Key points" aside={points.length ? <button type="button" className="link" onClick={() => void summarise()} disabled={busy !== null}>Rewrite</button> : undefined}>
          {points.length ? (
            <ul className="mt-3 space-y-2">
              {points.map((p, i) =>
                p.toLowerCase().startsWith("big idea:") ? (
                  <li key={i} className="border-l-[2px] border-ink pl-3 pt-0.5 italic">
                    {p}
                  </li>
                ) : (
                  <li key={i} className="grid grid-cols-[1rem_1fr]">
                    <span aria-hidden>·</span>
                    <span>{p.replace(/^[-*•]\s*/, "")}</span>
                  </li>
                ),
              )}
            </ul>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <p className="min-w-0 flex-1 text-text-2">A short list of what matters most in these notes. Try explaining a topic back first: reading a summary feels like learning but isn&apos;t.</p>
              <Button variant="secondary" onClick={() => void summarise()} disabled={busy !== null}>
                {busy === "summary" ? <Spinner /> : null} Write key points
              </Button>
            </div>
          )}
        </Section>

        <Section label="Add to these notes">
          <p className="mt-3 text-text-2">Type, or press the microphone and talk: say what you remember from the lecture and it is written down for you.</p>
          <AnswerField value={add} onChange={setAdd} rows={3} disabled={busy === "add"} label="More notes" placeholder="Speak or type more notes" className="mt-3" />
          <div className="mt-3">
            <Button onClick={() => void addNotes()} disabled={busy !== null || !add.trim()}>
              {busy === "add" ? <Spinner /> : null} Add to notebook
            </Button>
          </div>
        </Section>

        {error && (
          <p role="alert" className="border-l-[2px] border-dashed border-ink pl-3">
            {error}
          </p>
        )}

        <Section label="Your notes" aside={`${nb.notes.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words`}>
          <ul className="ui mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.75rem] text-muted">
            {nb.sources.map((s) => (
              <li key={s.id}>
                {KIND[s.kind] ?? "Source"}: {s.name}
              </li>
            ))}
          </ul>
          <div className="mt-4 whitespace-pre-wrap text-[1.0625rem] leading-[1.75]">{nb.notes.trim() || <span className="text-muted">No text in this notebook.</span>}</div>
        </Section>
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
