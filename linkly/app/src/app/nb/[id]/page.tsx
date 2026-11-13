"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { useToast } from "@/components/Toast";
import { ButtonLink } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { KIND_LABEL, topicDiagram, type DiagramKind } from "@/lib/diagram";
import { diagramInput, sketchInput } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { isDue } from "@/lib/srs";
import { isGhost, type ConceptMap, type Notebook } from "@/lib/types";
import { cn } from "@/lib/util";
import { PenLine, Repeat, Volume2 } from "lucide-react";

const REDRAW: DiagramKind[] = ["process", "cycle", "cause_effect", "hierarchy", "compare", "timeline", "graph", "formula"];

function Figure({ nb, map, n, drawing, sketching, onDraw, onSketch }: { nb: Notebook; map: ConceptMap; n: number; drawing: boolean; sketching: boolean; onDraw: (prefer: DiagramKind | "auto") => void; onSketch: () => void }) {
  const diagram = topicDiagram(map);
  const [nonce, setNonce] = useState(0);
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card)).length;
  return (
    <section id={`fig-${map.id}`} aria-labelledby={`fig-h-${map.id}`} className="sheet scroll-mt-20 overflow-hidden">
      <div className="flex items-start gap-3 border-b border-border p-4 sm:p-5">
        <span className="flex size-9 shrink-0 -rotate-6 items-center justify-center rounded-full border-[1.5px] border-ink bg-spot font-display text-base font-bold text-on-spot shadow-[2px_2px_0_0_var(--ink)]">{n}</span>
        <div className="min-w-0 flex-1">
          <h2 id={`fig-h-${map.id}`} className="text-xl leading-tight sm:text-2xl">
            {map.title}
          </h2>
          <p className="ui mt-1 text-[0.75rem] font-medium text-text-2" role="status">
            {drawing ? "Redrawing…" : `${KIND_LABEL[diagram.kind]} · ${map.concepts.length} ideas${due ? ` · ${due} due` : ""}`}
          </p>
        </div>
        <label className="ui shrink-0">
          <span className="sr-only">Draw {map.title} as</span>
          <select
            value=""
            disabled={drawing}
            onChange={(e) => {
              if (!e.target.value) return;
              setNonce((n) => n + 1);
              onDraw(e.target.value as DiagramKind | "auto");
            }}
            className="h-9 max-w-[7.5rem] rounded-full border-[1.5px] border-ink/30 bg-transparent px-2.5 text-[0.75rem] font-semibold focus:border-ink"
            aria-label={`Draw ${map.title} as`}
          >
            <option value="">Redraw</option>
            <option value="auto">Best fit</option>
            {REDRAW.filter((k) => k !== diagram.kind).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={cn("p-3 transition-opacity sm:p-5", drawing && "opacity-50")}>
        <DiagramView diagram={diagram} titled={false} sketch={map.lesson?.sketch} onSketch={onSketch} sketching={sketching} diagramNonce={nonce} />
      </div>
      <div className="ui grid grid-cols-3 gap-2 border-t border-border p-3 sm:p-4">
        {[
          { href: `/nb/${nb.id}/learn/${map.id}`, label: "Listen", icon: Volume2 },
          { href: `/session?mode=explain&nb=${nb.id}&map=${map.id}`, label: "Explain", icon: PenLine },
          { href: `/session?nb=${nb.id}&map=${map.id}`, label: "Quiz", icon: Repeat },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className={cn("press flex h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] border-ink text-[0.875rem] font-bold shadow-[var(--print)]", label === "Quiz" ? "bg-spot text-on-spot" : "bg-surface")}>
            <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        ))}
      </div>
      <Link href={`/nb/${nb.id}/map/${map.id}`} className="ui block border-t border-border py-2.5 text-center text-[0.75rem] font-medium text-text-2 hover:text-text">
        Edit ideas and connections
      </Link>
    </section>
  );
}

export default function NotebookPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook, updateNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const [drawing, setDrawing] = useState<string | null>(null);
  const [sketching, setSketching] = useState<string | null>(null);
  const asked = useRef(new Set<string>());
  const toast = useToast();

  const drawPicture = useCallback(
    async (map: ConceptMap) => {
      const cur = getNotebook(id);
      if (!cur) return;
      setSketching(map.id);
      try {
        const sk = await callAi("sketch", sketchInput(cur, map));
        updateNotebook(id, (n) => updateMap(n, map.id, (m) => ({ ...m, lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), sketch: sk } })));
      } catch (e) {
        toast(e instanceof Error ? e.message : "Couldn't draw that one. Try again.", "bad");
      } finally {
        setSketching((x) => (x === map.id ? null : x));
      }
    },
    [getNotebook, id, updateNotebook, toast],
  );

  const draw = useCallback(
    async (map: ConceptMap, prefer: DiagramKind | "auto") => {
      const cur = getNotebook(id);
      if (!cur) return;
      setDrawing(map.id);
      try {
        const d = await callAi("diagram", { ...diagramInput(cur, map), prefer });
        updateNotebook(id, (n) => updateMap(n, map.id, (m) => ({ ...m, lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), diagram: d } })));
      } catch {
        /* the drawing built from the connections stays */
      } finally {
        setDrawing((x) => (x === map.id ? null : x));
      }
    },
    [getNotebook, id, updateNotebook],
  );

  // Each topic gets a considered drawing once; until it arrives the page shows one built from the connections.
  useEffect(() => {
    if (!nb || drawing) return;
    const next = nb.maps.find((m) => !m.lesson?.diagram && m.concepts.length >= 2 && !asked.current.has(m.id));
    if (!next) return;
    asked.current.add(next.id);
    void draw(next, "auto");
  }, [nb, drawing, draw]);

  return (
    <AppShell>
      {ready && !nb ? (
        <NotebookMissing />
      ) : nb ? (
        <>
          <NotebookHeader nb={nb} />
          {nb.maps.length === 0 ? (
            <div className="sheet space-y-3 p-5 text-center">
              <h2 className="text-2xl">No diagrams yet</h2>
              <p className="text-text-2">Add more detail and Linkly will draw it.</p>
              <ButtonLink href={`/nb/${nb.id}/notes`}>Open notes</ButtonLink>
            </div>
          ) : (
            <div className="space-y-4">
              {nb.maps.length > 1 && (
                <nav aria-label="Topics" className="ui -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                  {nb.maps.map((m, i) => (
                    <a key={m.id} href={`#fig-${m.id}`} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-ink/30 bg-surface px-3 text-[0.8125rem] font-semibold hover:border-ink">
                      <span className="tabular-nums text-spot-text">{i + 1}</span>
                      {m.title}
                    </a>
                  ))}
                </nav>
              )}
              {nb.maps.map((m, i) => (
                <Figure key={m.id} nb={nb} map={m} n={i + 1} drawing={drawing === m.id} sketching={sketching === m.id} onDraw={(k) => void draw(m, k)} onSketch={() => void drawPicture(m)} />
              ))}
            </div>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
