"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, List, Pencil, Plus, Spline, Trash2, Wand2, X } from "lucide-react";
import { GraduationCap, Network } from "@/components/Icon3D";
import { useLinkly } from "@/lib/store/StoreProvider";
import { conceptById, newLink, updateMap } from "@/lib/notebook";
import { tidyMap } from "@/lib/layout";
import { isDue, linkLevel, LEVEL_LABELS, conceptLevel } from "@/lib/srs";
import { isGhost, linkVerb, type ConceptMap, type LinkRecord, type LinkType } from "@/lib/types";
import { cn, uid } from "@/lib/util";
import { ConceptMapCanvas } from "./ConceptMapCanvas";
import { ConceptDialog, LinkDialog } from "./Dialogs";
import { RecallCard, type TutorResult } from "../study/RecallCard";
import { Badge, Button, buttonClass } from "../ui";
import { useToast } from "../Toast";

type Panel = { kind: "tutor"; linkId: string } | { kind: "link"; linkId: string } | null;
type LinkDraft = { source?: string; target?: string; type?: LinkType; explanation?: string; editing?: string } | null;
export type MapView = "canvas" | "list";

const LEVEL_TONE = { new: "neutral", weak: "bad", learning: "warn", strong: "good" } as const;

/** Phones get the list by default: studying there means answering, not drawing. */
export function useDefaultView(): MapView {
  const [view, setView] = useState<MapView>("canvas");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- screen size is only known after mount
    if (window.matchMedia("(max-width: 767px)").matches) setView("list");
  }, []);
  return view;
}

function LinkRow({ map, link, onOpen }: { map: ConceptMap; link: LinkRecord; onOpen: () => void }) {
  const ghost = isGhost(link);
  const level = linkLevel(link);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full items-center gap-3 rounded-xl border border-border bg-surface p-3.5 text-left transition-all hover:border-border-strong hover:bg-surface-2/60"
      >
        <span
          aria-hidden
          className={cn(
            "self-stretch border-l-2",
            ghost ? "border-dashed border-muted" : "border-[var(--accent,var(--ink))]",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="ui flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.9375rem] font-semibold leading-snug text-text">
            <span>{conceptById(map, link.source)?.label}</span>
            <span className="text-[0.8125rem] font-normal text-text-2">{linkVerb(link.type)}</span>
            <span>{conceptById(map, link.target)?.label}</span>
          </div>
          <div className="mt-1.5">
            {ghost ? (
              <Badge tone="info">New · explain it</Badge>
            ) : (
              <Badge tone={LEVEL_TONE[level]}>
                {LEVEL_LABELS[level]}
                {isDue(link.card) ? " · due" : ""}
              </Badge>
            )}
          </div>
        </div>
        <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-text" aria-hidden />
      </button>
    </li>
  );
}

/** The map as lists: what to explain, what's fading, what's learned, and loose ideas. */
function MapList({
  map,
  onOpenLink,
  onAddLink,
  onEditConcept,
  allowEditConcepts,
}: {
  map: ConceptMap;
  onOpenLink: (id: string) => void;
  onAddLink: () => void;
  onEditConcept: (id: string) => void;
  allowEditConcepts: boolean;
}) {
  const ghosts = map.links.filter(isGhost);
  const fading = map.links.filter((l) => !isGhost(l) && isDue(l.card));
  const rest = map.links.filter((l) => !isGhost(l) && !isDue(l.card));
  const linked = new Set(map.links.flatMap((l) => [l.source, l.target]));
  const loose = map.concepts.filter((c) => !linked.has(c.id));
  const section = (title: string, hint: string, links: LinkRecord[]) =>
    links.length > 0 && (
      <section>
        <div className="flex items-center justify-between">
          <h3 className="text-[1rem] font-bold tracking-[-0.015em] text-text">{title}</h3>
          <span className="mono rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] text-muted">
            {links.length}
          </span>
        </div>
        <p className="ui mt-0.5 text-[0.8125rem] text-text-2">{hint}</p>
        <ul className="mt-2.5 space-y-2">
          {links.map((l) => (
            <LinkRow key={l.id} map={map} link={l} onOpen={() => onOpenLink(l.id)} />
          ))}
        </ul>
      </section>
    );

  return (
    <div className="mx-auto h-full max-w-3xl space-y-6 overflow-y-auto px-4 pb-24 pt-5">
      {section("To explain", "Found in your notes. Explain each one to make it yours.", ghosts)}
      {section("Due", "Review these before you forget them.", fading)}
      {section("Your links", "Tap one to practice it.", rest)}
      {map.links.length === 0 && <p className="ui text-sm text-text-2">No links yet. Add one to connect two ideas.</p>}
      <section>
        <h3 className="text-[1rem] font-bold tracking-[-0.015em] text-text">Ideas</h3>
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {map.concepts.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => allowEditConcepts && onEditConcept(c.id)}
                className={cn(
                  "ui flex h-9 items-center rounded-lg border px-3 text-[0.8125rem] font-medium transition-colors",
                  loose.includes(c)
                    ? "border-dashed border-border-strong text-text-2 hover:text-text"
                    : "border-border bg-surface text-text hover:border-border-strong hover:bg-surface-2",
                )}
                title={loose.includes(c) ? "Not connected yet" : LEVEL_LABELS[conceptLevel(map, c.id)]}
              >
                {c.label}
              </button>
            </li>
          ))}
        </ul>
        {loose.length > 0 && <p className="ui mt-2 text-xs text-muted">A dashed idea isn&apos;t connected to anything yet.</p>}
      </section>
      <Button variant="secondary" className="w-full" onClick={onAddLink}>
        <Plus className="size-4" aria-hidden /> Add a link
      </Button>
    </div>
  );
}

export function MapWorkspace({
  nbId,
  mapId,
  focusConceptId,
  onQuizFinished,
  coach,
  allowEditConcepts = true,
  openTutorFor,
  view = "canvas",
  onViewChange,
}: {
  nbId: string;
  mapId: string;
  focusConceptId?: string | null;
  onQuizFinished?: (r: TutorResult) => void;
  coach?: React.ReactNode;
  allowEditConcepts?: boolean;
  /** Open the tutor on this link (e.g. from a coach button). */
  openTutorFor?: string | null;
  view?: MapView;
  onViewChange?: (v: MapView) => void;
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
      setMap((m) => ({
        ...m,
        links: m.links.map((l) =>
          l.id === linkDraft.editing ? { ...l, source: v.source, target: v.target, type: v.type, explanation: v.explanation || undefined } : l,
        ),
      }));
      setLinkDraft(null);
      return;
    }
    const existing = map.links.find(
      (l) => (l.source === v.source && l.target === v.target) || (l.source === v.target && l.target === v.source),
    );
    if (existing && !isGhost(existing)) {
      toast("These two are already connected. Tap the link to change it.", "info");
      setLinkDraft(null);
      return;
    }
    // Drawing over a suggested (dashed) link replaces it with the student's own version.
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
      setMap((m) => ({
        ...m,
        concepts: m.concepts.map((c) => (c.id === conceptDraft.id ? { ...c, label: v.label, description: v.description || undefined } : c)),
      }));
    } else {
      const maxX = Math.max(0, ...map.concepts.map((c) => c.x));
      const minY = Math.min(...map.concepts.map((c) => c.y), 0);
      setMap((m) => ({
        ...m,
        concepts: [...m.concepts, { id: uid(8), label: v.label, description: v.description || undefined, x: maxX + 240, y: minY + 40 }],
      }));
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

  const selectedLinkId = panel ? panel.linkId : null;
  const panelLink = selectedLinkId ? map.links.find((l) => l.id === selectedLinkId) : undefined;
  const draftConcept = conceptDraft?.id ? conceptById(map, conceptDraft.id) : undefined;
  const ghostCount = map.links.filter(isGhost).length;
  const canvas = view === "canvas";

  const hint = coach ? null : !canvas ? null : linkMode ? (
    <>Tap one concept, then another, to connect them.</>
  ) : map.links.length === 0 ? (
    <>
      Drag from one concept&apos;s edge to another to connect them (or tap <b>Connect</b>).
    </>
  ) : ghostCount > 0 && !panel ? (
    <>
      {ghostCount === 1 ? "1 dashed link is" : `${ghostCount} dashed links are`} suggested from your notes. Select one to explain it.
    </>
  ) : null;

  return (
    <div className="relative flex h-full min-h-0 w-full">
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="z-10 flex flex-col gap-2 border-b border-border bg-surface/80 px-3.5 py-2 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-1.5">
            {nextQuizLink && (
              <Button size="sm" className="btn-accent" onClick={() => setPanel({ kind: "tutor", linkId: nextQuizLink.id })}>
                <GraduationCap className="size-3.5" aria-hidden /> Quiz me
              </Button>
            )}
            {allowEditConcepts && map.links.length > 0 && (
              <Link href={`/nb/${nbId}/learn/${mapId}`} className={buttonClass("secondary", "sm")}>
                Walkthrough
              </Link>
            )}
            {canvas && (
              <Button
                variant={linkMode ? "primary" : "secondary"}
                size="sm"
                aria-pressed={linkMode}
                onClick={() => setLinkMode((v) => !v)}
                title="Tap one concept, then another, to connect them"
              >
                <Spline className="size-3.5" aria-hidden /> {linkMode ? "Tap two concepts" : "Connect"}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setLinkDraft({})}>
              <Plus className="size-3.5" aria-hidden /> Link
            </Button>
            {allowEditConcepts && (
              <Button variant="secondary" size="sm" onClick={() => setConceptDraft({})}>
                <Plus className="size-3.5" aria-hidden /> Concept
              </Button>
            )}
            {canvas && allowEditConcepts && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMap(tidyMap);
                  toast("Map tidied: linked ideas are now next to each other.", "good");
                }}
                title="Re-arrange so linked ideas sit near each other"
              >
                <Wand2 className="size-3.5" aria-hidden /> Tidy up
              </Button>
            )}
            {onViewChange && (
              <div role="group" aria-label="View" className="ml-auto inline-flex shrink-0 rounded-xl border border-border bg-surface-2/70 p-0.5">
                <button
                  type="button"
                  aria-pressed={canvas}
                  onClick={() => onViewChange("canvas")}
                  className={cn(
                    "ui flex h-7.5 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium transition-all",
                    canvas ? "bg-surface text-text shadow-2xs ring-1 ring-border-strong/60 font-semibold" : "text-text-2 hover:text-text",
                  )}
                >
                  <Network className="size-3.5" aria-hidden /> Map
                </button>
                <button
                  type="button"
                  aria-pressed={!canvas}
                  onClick={() => onViewChange("list")}
                  className={cn(
                    "ui flex h-7.5 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium transition-all",
                    !canvas ? "bg-surface text-text shadow-2xs ring-1 ring-border-strong/60 font-semibold" : "text-text-2 hover:text-text",
                  )}
                >
                  <List className="size-3.5" aria-hidden /> List
                </button>
              </div>
            )}
          </div>
          {hint && (
            <p role="status" className="ui rounded-lg border border-border bg-surface-2/60 px-3 py-1.5 text-[0.8125rem] text-text-2">
              {hint}
            </p>
          )}
        </div>

        <div className="relative min-h-0 flex-1">
          {coach && <div className="pointer-events-none absolute inset-x-3 bottom-16 z-10 flex justify-center md:bottom-6">{coach}</div>}
          {canvas ? (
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
          ) : (
            <MapList
              map={map}
              onOpenLink={(id) => setPanel({ kind: "link", linkId: id })}
              onAddLink={() => setLinkDraft({})}
              onEditConcept={(id) => setConceptDraft({ id })}
              allowEditConcepts={allowEditConcepts}
            />
          )}
        </div>
      </div>

      {panel && (
        <>
          <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs md:hidden" aria-hidden onClick={() => setPanel(null)} />
          <aside
            className={cn(
              "fixed inset-x-0 bottom-0 z-40 flex h-[78dvh] flex-col rounded-t-2xl border-t border-border-strong bg-surface shadow-2xl",
              "md:static md:z-auto md:h-auto md:w-[25rem] md:rounded-none md:border-l md:border-t-0 md:border-border md:shadow-none",
            )}
            aria-label={panel.kind === "tutor" ? "Quiz" : "Link details"}
          >
            <div className="relative flex h-11 shrink-0 items-center justify-between border-b border-border/70 px-4">
              <span aria-hidden className="mx-auto h-1.5 w-10 rounded-pill bg-border-strong md:hidden" />
              <span className="ui hidden text-[0.75rem] font-semibold tracking-[0.06em] text-muted uppercase md:inline">
                {panel.kind === "tutor" ? "Active Recall" : "Connection Inspector"}
              </span>
              <button
                type="button"
                onClick={() => setPanel(null)}
                aria-label="Close panel"
                className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1">
              {panel.kind === "tutor" && (
                <div className="h-full overflow-y-auto p-5">
                  <RecallCard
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
                </div>
              )}
              {panel.kind === "link" && panelLink && (
                <div className="space-y-4 p-5">
                  <div className="font-display text-lg font-bold leading-snug text-text">
                    {conceptById(map, panelLink.source)?.label}{" "}
                    <span className="ui rounded-md border border-border bg-surface-2 px-1.5 py-0.5 align-middle text-[0.75rem] font-medium text-text-2">
                      {linkVerb(panelLink.type)}
                    </span>{" "}
                    {conceptById(map, panelLink.target)?.label}
                  </div>
                  {panelLink.explanation && (
                    <p className="read rounded-xl border border-border bg-surface-2/50 px-4 py-3 text-[0.9375rem] text-text-2">
                      “{panelLink.explanation}”
                    </p>
                  )}
                  {isGhost(panelLink) ? (
                    <p className="ui rounded-xl border border-border bg-surface-2/60 p-3 text-[0.8125rem] font-medium text-text-2">
                      <span className="hl rounded-[5px] px-1 py-px font-semibold text-text">New.</span> This connection was found in your notes. Explain it in your own words to lock it in.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={LEVEL_TONE[linkLevel(panelLink)]}>{LEVEL_LABELS[linkLevel(panelLink)]}</Badge>
                      {isDue(panelLink.card) && <Badge tone="warn">Review due</Badge>}
                      {panelLink.card && (
                        <Badge>
                          Next review <span className="mono">{new Date(panelLink.card.due).toLocaleDateString()}</span>
                        </Badge>
                      )}
                    </div>
                  )}
                  <Button className="btn-accent w-full" size="lg" onClick={() => setPanel({ kind: "tutor", linkId: panelLink.id })}>
                    <GraduationCap className="size-4" aria-hidden /> {isGhost(panelLink) ? "Explain this link" : "Quiz me on this link"}
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() =>
                        setLinkDraft({
                          source: panelLink.source,
                          target: panelLink.target,
                          type: panelLink.type,
                          explanation: panelLink.explanation,
                          editing: panelLink.id,
                        })
                      }
                    >
                      <Pencil className="size-3.5" aria-hidden /> Edit
                    </Button>
                    <Button variant="danger" size="sm" className="flex-1" onClick={() => deleteLink(panelLink.id)}>
                      <Trash2 className="size-3.5" aria-hidden /> Delete
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </>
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
