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
import { Badge, Button, ButtonLink, Card, EmptyState, ProgressBar } from "@/components/ui";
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

function MapCard({ nbId, map }: { nbId: string; map: ConceptMap }) {
  const now = new Date();
  const lit = map.concepts.filter((c) => conceptMastery(map, c.id, now) >= LIT_THRESHOLD).length;
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card, now)).length;
  const ghosts = map.links.filter(isGhost).length;
  const fresh = map.links.filter((l) => !isGhost(l) && !l.card).length;
  const real = map.links.filter((l) => !isGhost(l));
  const learned = real.filter((l) => l.card).length;
  return (
    <div className="group relative flex flex-col sheet p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg leading-tight">
          {/* The whole card opens the map; the Learn button sits above this link. */}
          <Link href={`/nb/${nbId}/map/${map.id}`} className="after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-['']">
            {map.title}
          </Link>
        </h3>
        <ChevronRight className="size-5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <p className="mt-1 text-sm text-text-2">
        {map.concepts.length} concepts · {real.length} links · {lit} stars lit
      </p>
      <ProgressBar className="mt-3" value={map.links.length ? learned / map.links.length : 0} label={`${map.title}: links learned`} />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {map.links.length === 0 && <Badge tone="info">Start connecting</Badge>}
        {due > 0 && <Badge tone="warn">{due} fading</Badge>}
        {ghosts > 0 && <Badge tone="info">{ghosts} to explain</Badge>}
        {fresh > 0 && <Badge>{fresh} to quiz</Badge>}
        {map.links.length > 0 && !ghosts && !fresh && !due && <Badge tone="good">All learned</Badge>}
      </div>
      {map.links.length > 0 && (
        <Link
          href={`/nb/${nbId}/learn/${map.id}`}
          className="relative z-10 mt-4 inline-flex h-10 w-fit items-center gap-1.5 rounded-2xl bg-primary-soft px-3.5 text-sm font-extrabold text-primary hover:brightness-95"
        >
          <Presentation className="size-4" aria-hidden /> {ghosts > 0 ? "Learn this map" : "Watch the lesson"}
        </Link>
      )}
    </div>
  );
}

/** The one thing to do next in this notebook. */
function NextStep({ nb }: { nb: Notebook }) {
  const learnMap = nb.maps.find((m) => m.links.some(isGhost));
  const due = nb.maps.reduce((n, m) => n + m.links.filter((l) => !isGhost(l) && isDue(l.card)).length, 0);
  if (!learnMap && !due) return null;
  return (
    <div className="flex flex-col gap-4 rounded-[var(--radius-card)] bg-primary-soft p-5 sm:flex-row sm:items-center">
      <Lin size={56} mood="curious" className="hidden shrink-0 sm:block" />
      <div className="min-w-0 flex-1">
        <div className="font-extrabold">{learnMap ? `Next: learn "${learnMap.title}"` : `${due} ${due === 1 ? "link is" : "links are"} fading`}</div>
        <p className="text-sm text-text-2">
          {learnMap ? "Lin explains it with a picture and a walkthrough, then asks you to explain each link." : "A quick review brings them back before you forget."}
        </p>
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
            <Link href="/home" className="-ml-2 inline-flex h-9 items-center gap-1 rounded-xl px-2 text-sm font-bold text-text-2 hover:bg-surface-2">
              <ChevronLeft className="size-4" aria-hidden /> Home
            </Link>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                {nb.subject && <div className="text-sm font-extrabold uppercase tracking-wider text-primary">{nb.subject}</div>}
                <h1 className="mt-1 text-3xl sm:text-4xl">{nb.title}</h1>
                <p className="mt-1 text-text-2">
                  {nb.maps.length} {nb.maps.length === 1 ? "map" : "maps"} · {litStars(nb)} stars lit · {Math.round(notebookMastery(nb) * 100)}% mastered
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setShare(true)}>
                  <Share2 className="size-4" aria-hidden /> Share
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setConfirmDelete(true)} aria-label="Delete notebook">
                  <Trash2 className="size-5" aria-hidden />
                </Button>
              </div>
            </div>
            <NotebookTabs nbId={nb.id} className="max-w-md" />
          </header>

          <NextStep nb={nb} />

          <section aria-labelledby="maps-h">
            <h2 id="maps-h" className="text-xl">
              Concept maps
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {nb.maps.map((m) => (
                <MapCard key={m.id} nbId={nb.id} map={m} />
              ))}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <ExamCard nb={nb} />
            <Card>
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-5 text-coral" aria-hidden />
                <h2 className="text-lg">Myth cards</h2>
              </div>
              {nb.myths.length === 0 ? (
                <p className="mt-2 text-sm text-text-2">No myths spotted yet. When Lin notices a pattern in wrong answers, it becomes a myth card here for you to bust.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {nb.myths.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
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
                  <li key={s.id} className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-sm">
                    <Icon className="size-4 text-text-2" aria-hidden /> {s.name}
                    {s.chars > 0 && <span className="text-text-2">· {Math.round(s.chars / 100) / 10}k chars</span>}
                  </li>
                );
              })}
            </ul>
            <details className="mt-3 rounded-2xl border border-border bg-surface p-4">
              <summary className="cursor-pointer font-bold">View notes text</summary>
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
