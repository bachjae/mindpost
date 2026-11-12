"use client";
import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FileText, Image as ImageIcon, Layers, Mic, Presentation, Share2, ShieldAlert, Trash2, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ExamCard } from "@/components/ExamCard";
import { Lin } from "@/components/Lin";
import { Modal } from "@/components/Modal";
import { NotebookTabs } from "@/components/NotebookTabs";
import { ShareDialog } from "@/components/ShareDialog";
import { MythTutor } from "@/components/tutor/MythTutor";
import { Badge, Button, ButtonLink, Card, EmptyState, buttonClass } from "@/components/ui";
import { LineBullet, StationRun } from "@/components/LineBullet";
import { notebookLine } from "@/lib/lines";
import { useLinkly } from "@/lib/store/StoreProvider";
import { conceptMastery, isDue, litStars, notebookMastery, LIT_THRESHOLD } from "@/lib/srs";
import { isGhost, type ConceptMap, type Notebook, type SourceKind } from "@/lib/types";

const SOURCE_ICON: Record<SourceKind, typeof FileText> = {
  text: FileText,
  pdf: Upload,
  slides: Upload,
  speech: Mic,
  image: ImageIcon,
  quizlet: Layers,
  anki: Layers,
  share: Share2,
};

function MapRow({ nb, map }: { nb: Notebook; map: ConceptMap }) {
  const now = new Date();
  const line = notebookLine(nb);
  const lit = map.concepts.filter((c) => conceptMastery(map, c.id, now) >= LIT_THRESHOLD).length;
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card, now)).length;
  const ghosts = map.links.filter(isGhost).length;
  const fresh = map.links.filter((l) => !isGhost(l) && !l.card).length;
  const real = map.links.filter((l) => !isGhost(l));
  return (
    <li className="flex flex-col gap-3 rounded-3xl border-2 border-border p-4 sm:flex-row sm:items-center sm:gap-5 xl:flex-col xl:items-stretch">
      <div className="min-w-0 flex-1">
        <h3 className="text-xl leading-tight">
          <Link href={`/nb/${nb.id}/map/${map.id}`} className="hover:underline">
            {map.title}
          </Link>
        </h3>
        <p className="mt-2 flex flex-wrap gap-1.5 text-[0.8125rem] font-extrabold text-text-2">
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{map.concepts.length} ideas</span>
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{real.length} links</span>
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{lit} learned</span>
          {due > 0 && <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-amber">{due} to review</span>}
          {ghosts > 0 && <span className="rounded-full bg-blue-soft px-2.5 py-0.5 text-blue">{ghosts} to explain</span>}
          {fresh > 0 && <span className="rounded-full bg-surface-2 px-2.5 py-0.5">{fresh} to quiz</span>}
        </p>
        <div className="mt-3 max-w-sm">
          <StationRun done={lit} total={map.concepts.length} color={line.color} />
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {map.links.length > 0 && (
          <Link href={`/nb/${nb.id}/learn/${map.id}`} className={buttonClass(ghosts > 0 ? "primary" : "secondary", "sm")}>
            <Presentation className="size-4" aria-hidden /> {ghosts > 0 ? "Learn this" : "Watch the lesson"}
          </Link>
        )}
        <Link href={`/nb/${nb.id}/map/${map.id}`} className={buttonClass("secondary", "sm")} aria-label={`Open map: ${map.title}`}>
          Map <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </li>
  );
}

/** The one thing to do next in this notebook. */
function NextStep({ nb }: { nb: Notebook }) {
  const learnMap = nb.maps.find((m) => m.links.some(isGhost));
  const due = nb.maps.reduce((n, m) => n + m.links.filter((l) => !isGhost(l) && isDue(l.card)).length, 0);
  if (!learnMap && !due) return null;
  return (
    <div className="flex flex-col gap-4 rounded-3xl bg-primary-soft p-5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Lin size={72} mood={learnMap ? "teach" : "thinking"} />
        <div className="min-w-0 flex-1">
          <div className="sign">Next up</div>
          <div className="mt-0.5 text-xl font-black">{learnMap ? `Learn "${learnMap.title}"` : `${due} ${due === 1 ? "link needs" : "links need"} a review`}</div>
          <p className="text-sm font-semibold text-text-2">
          {learnMap ? "Lin explains it with a picture and a walkthrough, then asks you to explain each link." : "A quick review brings them back before you forget."}
          </p>
        </div>
      </div>
      {learnMap ? (
        <ButtonLink href={`/nb/${nb.id}/learn/${learnMap.id}`}>
          <Presentation className="size-5" aria-hidden /> Start lesson
        </ButtonLink>
      ) : (
        <ButtonLink href="/session?min=5">Review now</ButtonLink>
      )}
    </div>
  );
}

export default function NotebookPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { getNotebook, deleteNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const [share, setShare] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [mythId, setMythId] = useState<string | null>(null);

  if (ready && !nb) {
    return (
      <AppShell>
        <EmptyState title="Notebook not found" body="It may have been deleted.">
          <ButtonLink href="/home">Back home</ButtonLink>
        </EmptyState>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {nb && (
        <div className="space-y-8">
          <header className="space-y-4">
            <Link href="/home" className="-ml-1 inline-flex h-9 items-center gap-1 text-sm font-bold text-text-2 hover:text-text">
              <ChevronLeft className="size-4" aria-hidden /> Home
            </Link>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <LineBullet nb={nb} size={60} />
                <div className="min-w-0">
                {nb.subject && nb.subject !== "General" && <div className="sign">{nb.subject}</div>}
                <h1 className="text-3xl sm:text-4xl">{nb.title}</h1>
                <p className="mt-1 text-[0.9375rem] font-bold text-text-2">
                  {nb.maps.length} {nb.maps.length === 1 ? "topic" : "topics"} · {litStars(nb)} ideas learned · {Math.round(notebookMastery(nb) * 100)}% mastered
                </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setShare(true)}>
                  <Share2 className="size-4" aria-hidden /> Share
                </Button>
                <Button variant="secondary" onClick={() => setConfirmDelete(true)} aria-label="Delete notebook" className="text-coral">
                  <Trash2 className="size-4" aria-hidden /> Delete
                </Button>
              </div>
            </div>
            <NotebookTabs nbId={nb.id} className="max-w-md" />
          </header>

          <NextStep nb={nb} />

          <section aria-labelledby="maps-h">
            <h2 id="maps-h" className="mb-3 text-2xl">
              Topics
            </h2>
            <ul className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">
              {nb.maps.map((m) => (
                <MapRow key={m.id} nb={nb} map={m} />
              ))}
            </ul>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <ExamCard nb={nb} />
            <Card>
              <div className="flex items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-coral-soft"><ShieldAlert className="size-5 text-coral" strokeWidth={2.5} aria-hidden /></span>
                <h2 className="text-xl">Myth cards</h2>
              </div>
              {nb.myths.length === 0 ? (
                <p className="mt-2 text-[0.9375rem] font-semibold text-text-2">No myths spotted yet. When Lin notices a pattern in wrong answers, it becomes a myth card here for you to bust.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {nb.myths.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
                      <div className="min-w-0">
                        <div className="font-bold">{m.title}</div>
                        <div className="truncate text-sm text-text-2">“{m.statement}”</div>
                      </div>
                      {m.status === "busted" ? (
                        <Badge tone="good">Busted</Badge>
                      ) : (
                        <Button size="sm" onClick={() => setMythId(m.id)}>
                          Bust it ({m.bustCount}/2)
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <section aria-labelledby="src-h">
            <h2 id="src-h" className="text-lg">
              Sources
            </h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {nb.sources.map((s) => {
                const Icon = SOURCE_ICON[s.kind] ?? FileText;
                return (
                  <li key={s.id} className="flex items-center gap-1.5 rounded-full border-2 border-border px-3 py-1.5 text-sm font-bold">
                    <Icon className="size-4 text-text-2" aria-hidden /> {s.name}
                    {s.chars > 0 && <span className="text-text-2">· {Math.round(s.chars / 100) / 10}k chars</span>}
                  </li>
                );
              })}
            </ul>
            <details className="mt-3 rounded-3xl border-2 border-border bg-surface p-4">
              <summary className="cursor-pointer font-black">View notes text</summary>
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap font-sans text-sm text-text-2">{nb.notes}</pre>
            </details>
          </section>

          <ShareDialog notebookId={nb.id} open={share} onClose={() => setShare(false)} />
          <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this notebook?">
            <p className="text-text-2">This removes its maps, progress and myth cards. This can&apos;t be undone.</p>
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
          <Modal open={!!mythId} onClose={() => setMythId(null)} title="Bust a myth" wide>
            <div className="h-[60dvh]">{mythId && <MythTutor nbId={nb.id} mythId={mythId} onFinished={() => setMythId(null)} />}</div>
          </Modal>
        </div>
      )}
    </AppShell>
  );
}
