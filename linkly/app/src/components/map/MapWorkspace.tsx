"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GraduationCap, List, Plus, Presentation, Spline, X, Pencil, Trash2 } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { conceptById, newLink, updateMap } from "@/lib/notebook";
import { isDue, linkLevel, LEVEL_LABELS, conceptLevel } from "@/lib/srs";
import { isGhost, linkVerb, type LinkType } from "@/lib/types";
import { cn, uid } from "@/lib/util";
import { ConceptMapCanvas } from "./ConceptMapCanvas";
import { ConceptDialog, LinkDialog } from "./Dialogs";
import { LinkTutor, type TutorResult } from "../tutor/LinkTutor";
import { Badge, Button, buttonClass } from "../ui";
import { useToast } from "../Toast";

type Panel = { kind: "tutor"; linkId: string } | { kind: "link"; linkId: string } | { kind: "list" } | null;
type LinkDraft = { source?: string; target?: string; type?: LinkType; explanation?: string; editing?: string } | null;

export function MapWorkspace({
  nbId,
  mapId,
  focusConceptId,
  onQuizFinished,
  coach,
  allowEditConcepts = true,
  openTutorFor,
}: {
  nbId: string;
  mapId: string;
  focusConceptId?: string | null;
  onQuizFinished?: (r: TutorResult) => void;
  coach?: React.ReactNode;
  allowEditConcepts?: boolean;
  /** Open the tutor on this link (e.g. from a coach button). */
  openTutorFor?: string | null;
}) {
  const { getNotebook, updateNotebook } = useLinkly();
  const toast = useToast();
  const nb = getNotebook(nbId);
  const map = nb?.maps.find((m) => m.id === mapId);
  const [panel, setPanel] = useState<Panel>(null);
  const [linkMode, setLinkMode] = useState(false);
  const [linkDraft, setLinkDraft] = useState<LinkDraft>(null);
  const [conceptDraft, setConceptDraft] = useState<{ id?: string } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a parent asked to open the tutor
    if (openTutorFor) setPanel({ kind: "tutor", linkId: openTutorFor });
  }, [openTutorFor]);

  const nextQuizLink = useMemo(() => {
    if (!map) return null;
    const now = new Date();
    return map.links.find((l) => !isGhost(l) && isDue(l.card, now)) ?? map.links.find((l) => isGhost(l)) ?? map.links.find((l) => !l.card) ?? null;
  }, [map]);

  if (!nb || !map) return null;

  const setMap = (fn: Parameters<typeof updateMap>[2]) => updateNotebook(nbId, (cur) => updateMap(cur, mapId, fn));

  const saveLink = (v: { source: string; target: string; type: LinkType; explanation: string }) => {
    if (linkDraft?.editing) {
      setMap((m) => ({ ...m, links: m.links.map((l) => (l.id === linkDraft.editing ? { ...l, source: v.source, target: v.target, type: v.type, explanation: v.explanation || undefined } : l)) }));
      setLinkDraft(null);
      return;
    }
    const existing = map.links.find((l) => (l.source === v.source && l.target === v.target) || (l.source === v.target && l.target === v.source));
    if (existing && !isGhost(existing)) {
      toast("These two are already connected. Click the link to change it.", "info");
      setLinkDraft(null);
      return;
    }
    // Drawing over one of Lin's dashed links replaces it with the student's own version.
    const link = newLink(v.source, v.target, v.type, v.explanation);
    setMap((m) => ({ ...m, links: [...m.links.filter((l) => l.id !== existing?.id), link] }));
    setLinkDraft(null);
    setLinkMode(false);
    setPanel({ kind: "tutor", linkId: link.id });
  };

  const deleteLink = (id: string) => {
    setMap((m) => ({ ...m, links: m.links.filter((l) => l.id !== id) }));
    setLinkDraft(null);
    setPanel(null);
  };

  const saveConcept = (v: { label: string; description: string }) => {
    if (conceptDraft?.id) {
      setMap((m) => ({ ...m, concepts: m.concepts.map((c) => (c.id === conceptDraft.id ? { ...c, label: v.label, description: v.description || undefined } : c)) }));
    } else {
      const maxX = Math.max(0, ...map.concepts.map((c) => c.x));
      const minY = Math.min(...map.concepts.map((c) => c.y), 0);
      setMap((m) => ({ ...m, concepts: [...m.concepts, { id: uid(8), label: v.label, description: v.description || undefined, x: maxX + 240, y: minY + 40 }] }));
    }
    setConceptDraft(null);
  };

  const deleteConcept = (id: string) => {
    setMap((m) => ({
      ...m,
      concepts: m.concepts.filter((c) => c.id !== id),
      links: m.links.filter((l) => l.source !== id && l.target !== id),
    }));
    setConceptDraft(null);
    setPanel(null);
  };

  const selectedLinkId = panel && (panel.kind === "tutor" || panel.kind === "link") ? panel.linkId : null;
  const panelLink = selectedLinkId ? map.links.find((l) => l.id === selectedLinkId) : undefined;
  const draftConcept = conceptDraft?.id ? conceptById(map, conceptDraft.id) : undefined;
  const ghostCount = map.links.filter(isGhost).length;

  return (
    <div className="relative flex h-full min-h-0 w-full">
      <div className="relative min-w-0 flex-1">
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-2">
          {allowEditConcepts && (
            <Button variant="secondary" size="sm" onClick={() => setConceptDraft({})}>
              <Plus className="size-4" aria-hidden /> Concept
            </Button>
          )}
          <Button
            variant={linkMode ? "primary" : "secondary"}
            size="sm"
            aria-pressed={linkMode}
            onClick={() => setLinkMode((v) => !v)}
            title="Tap one concept, then another, to connect them"
          >
            <Spline className="size-4" aria-hidden /> {linkMode ? "Tap two concepts…" : "Connect"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setLinkDraft({})}>
            <Plus className="size-4" aria-hidden /> Link
          </Button>
          {nextQuizLink && (
            <Button size="sm" onClick={() => setPanel({ kind: "tutor", linkId: nextQuizLink.id })}>
              <GraduationCap className="size-4" aria-hidden /> Quiz me
            </Button>
          )}
          {allowEditConcepts && map.links.length > 0 && (
            <Link href={`/nb/${nbId}/learn/${mapId}`} className={buttonClass("secondary", "sm")}>
              <Presentation className="size-4" aria-hidden /> Learn
            </Link>
          )}
          <Button variant="ghost" size="sm" className="ml-auto bg-surface/80" aria-pressed={panel?.kind === "list"} onClick={() => setPanel(panel?.kind === "list" ? null : { kind: "list" })}>
            <List className="size-4" aria-hidden /> List view
          </Button>
        </div>
        {coach ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-16 z-10 flex justify-center md:bottom-6">{coach}</div>
        ) : map.links.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-3 top-16 z-10 flex justify-center">
            <div className="animate-pop rounded-2xl border border-border bg-surface/95 px-4 py-2.5 text-sm font-semibold shadow-[var(--shadow)]">
              Drag from one concept&apos;s edge to another to connect them (or tap <b>Connect</b>). Then Lin asks why.
            </div>
          </div>
        ) : ghostCount > 0 && !panel ? (
          <div className="pointer-events-none absolute inset-x-3 top-16 z-10 flex justify-center">
            <div className="rounded-2xl border border-dashed border-muted bg-surface/95 px-4 py-2 text-sm font-semibold">
              {ghostCount === 1 ? "1 dashed link is" : `${ghostCount} dashed links are`} Lin&apos;s guess. Tap one to explain it, or argue it&apos;s wrong.
            </div>
          </div>
        ) : null}
        <ConceptMapCanvas
          map={map}
          selectedLinkId={selectedLinkId}
          focusConceptId={focusConceptId}
          linkMode={linkMode}
          onConnect={(source, target) => setLinkDraft({ source, target })}
          onSelectLink={(linkId) => setPanel({ kind: "link", linkId })}
          onMoveConcept={(id, x, y) => setMap((m) => ({ ...m, concepts: m.concepts.map((c) => (c.id === id ? { ...c, x, y } : c)) }))}
          onEditConcept={(id) => allowEditConcepts && setConceptDraft({ id })}
        />
      </div>

      {panel && (
        <aside
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 flex h-[72dvh] flex-col rounded-t-3xl border-t border-border bg-surface shadow-[var(--shadow)]",
            "md:static md:z-auto md:h-auto md:w-[400px] md:rounded-none md:border-l md:border-t-0 md:shadow-none",
          )}
          aria-label={panel.kind === "tutor" ? "Lin tutor" : panel.kind === "list" ? "Concepts and links" : "Link details"}
        >
          <div className="flex items-center justify-end px-2 pt-2">
            <button type="button" onClick={() => setPanel(null)} aria-label="Close panel" className="flex size-9 items-center justify-center rounded-full text-text-2 hover:bg-surface-2">
              <X className="size-5" />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            {panel.kind === "tutor" && (
              <LinkTutor
                key={panel.linkId}
                nbId={nbId}
                mapId={mapId}
                linkId={panel.linkId}
                onFinished={(r) => {
                  onQuizFinished?.(r);
                  setPanel(null);
                }}
                onSkip={() => setPanel(null)}
              />
            )}
            {panel.kind === "link" && panelLink && (
              <div className="space-y-4 p-4">
                <div className="text-lg font-bold">
                  {conceptById(map, panelLink.source)?.label} <span className="text-primary">{linkVerb(panelLink.type)}</span> {conceptById(map, panelLink.target)?.label}
                </div>
                {panelLink.explanation && <p className="rounded-xl bg-surface-2 p-3 text-text-2">“{panelLink.explanation}”</p>}
                {isGhost(panelLink) ? (
                  <p className="rounded-xl border border-dashed border-muted p-3 text-sm text-text-2">
                    Lin drew this link from your notes. Explain it to make it yours, or argue that it&apos;s wrong.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={{ new: "neutral", weak: "bad", learning: "warn", strong: "good" }[linkLevel(panelLink)] as "neutral"}>{LEVEL_LABELS[linkLevel(panelLink)]}</Badge>
                    {isDue(panelLink.card) && <Badge tone="warn">Fading, review due</Badge>}
                    {panelLink.card && <Badge>Next review {new Date(panelLink.card.due).toLocaleDateString()}</Badge>}
                  </div>
                )}
                <Button className="w-full" onClick={() => setPanel({ kind: "tutor", linkId: panelLink.id })}>
                  <GraduationCap className="size-4" aria-hidden /> {isGhost(panelLink) ? "Explain this link" : "Quiz me on this link"}
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => setLinkDraft({ source: panelLink.source, target: panelLink.target, type: panelLink.type, explanation: panelLink.explanation, editing: panelLink.id })}
                  >
                    <Pencil className="size-4" aria-hidden /> Edit
                  </Button>
                  <Button variant="secondary" className="flex-1 text-coral" onClick={() => deleteLink(panelLink.id)}>
                    <Trash2 className="size-4" aria-hidden /> Delete
                  </Button>
                </div>
              </div>
            )}
            {panel.kind === "list" && (
              <div className="h-full overflow-y-auto p-4">
                <h3 className="font-bold">Concepts</h3>
                <ul className="mt-2 space-y-1">
                  {map.concepts.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-2">
                      <button type="button" className="text-left font-semibold" onClick={() => allowEditConcepts && setConceptDraft({ id: c.id })}>
                        {c.label}
                      </button>
                      <span className="text-xs font-bold text-text-2">{LEVEL_LABELS[conceptLevel(map, c.id)]}</span>
                    </li>
                  ))}
                </ul>
                <h3 className="mt-5 font-bold">Links</h3>
                {map.links.length === 0 && <p className="mt-2 text-sm text-text-2">No links yet. Use “+ Link” to connect two concepts.</p>}
                <ul className="mt-2 space-y-1">
                  {map.links.map((l) => (
                    <li key={l.id}>
                      <button type="button" className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2" onClick={() => setPanel({ kind: "link", linkId: l.id })}>
                        <b>{conceptById(map, l.source)?.label}</b> {linkVerb(l.type)} <b>{conceptById(map, l.target)?.label}</b>{" "}
                        <span className="text-text-2">· {isGhost(l) ? "Lin's guess, not explained yet" : LEVEL_LABELS[linkLevel(l)]}{isDue(l.card) ? " · fading" : ""}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>
      )}

      {linkDraft && (
        <LinkDialog
          open
          map={map}
          initial={{ ...linkDraft, editing: !!linkDraft.editing }}
          onClose={() => setLinkDraft(null)}
          onSave={saveLink}
          onDelete={linkDraft.editing ? () => deleteLink(linkDraft.editing!) : undefined}
        />
      )}
      {conceptDraft && (
        <ConceptDialog
          open
          initial={draftConcept ? { label: draftConcept.label, description: draftConcept.description } : undefined}
          onClose={() => setConceptDraft(null)}
          onSave={saveConcept}
          onDelete={draftConcept ? () => deleteConcept(draftConcept.id) : undefined}
        />
      )}
    </div>
  );
}
