"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { ButtonLink } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { KIND_LABEL, topicDiagram, type DiagramKind } from "@/lib/diagram";
import { diagramInput } from "@/lib/lesson";
import { updateMap } from "@/lib/notebook";
import { useLinkly } from "@/lib/store/StoreProvider";
import { isDue } from "@/lib/srs";
import { isGhost, type ConceptMap, type Notebook } from "@/lib/types";

const REDRAW: DiagramKind[] = ["process", "cycle", "cause_effect", "hierarchy", "compare", "timeline"];

function Figure({ nb, map, n, drawing, onDraw }: { nb: Notebook; map: ConceptMap; n: number; drawing: boolean; onDraw: (prefer: DiagramKind | "auto") => void }) {
  const diagram = topicDiagram(map);
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card)).length;
  const fresh = map.links.filter((l) => isGhost(l) || !l.card).length;
  return (
    <section id={`fig-${map.id}`} aria-labelledby={`fig-h-${map.id}`} className="scroll-mt-6 border-t border-ink pt-4">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="label">
          Fig. {n} · {KIND_LABEL[diagram.kind]}
        </div>
        <span className="ui text-[0.75rem] text-muted" role="status">
          {drawing ? "Redrawing" : `${map.concepts.length} ideas${due ? ` · ${due} due` : ""}${fresh ? ` · ${fresh} new` : ""}`}
        </span>
        <h2 id={`fig-h-${map.id}`} className="w-full text-2xl">
          {map.title}
        </h2>
      </div>
      <div className={drawing ? "opacity-50 transition-opacity" : "transition-opacity"}>
        <DiagramView diagram={diagram} titled={false} />
      </div>
      <div className="ui mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.8125rem]">
        <Link href={`/nb/${nb.id}/learn/${map.id}`} className="link">
          Walk me through it
        </Link>
        <Link href={`/session?mode=explain&nb=${nb.id}&map=${map.id}`} className="link">
          Explain it back
        </Link>
        {map.links.length > 0 && (
          <Link href={`/session?nb=${nb.id}&map=${map.id}`} className="link">
            Quiz this topic
          </Link>
        )}
        <span className="ml-auto flex items-center gap-4 text-text-2">
          <label className="flex items-center gap-1.5">
            Draw as
            <select
              value=""
              disabled={drawing}
              onChange={(e) => e.target.value && onDraw(e.target.value as DiagramKind | "auto")}
              className="h-8 rounded-[3px] border border-border-strong bg-transparent px-1.5 text-text focus:border-ink"
              aria-label={`Draw ${map.title} as`}
            >
              <option value="">{KIND_LABEL[diagram.kind]}</option>
              <option value="auto">Best fit</option>
              {REDRAW.filter((k) => k !== diagram.kind).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <Link href={`/nb/${nb.id}/map/${map.id}`} className="link hover:text-text">
            Edit ideas
          </Link>
        </span>
      </div>
    </section>
  );
}

export default function NotebookPage() {
  const { id } = useParams<{ id: string }>();
  const { getNotebook, updateNotebook, ready } = useLinkly();
  const nb = getNotebook(id);
  const [drawing, setDrawing] = useState<string | null>(null);
  const asked = useRef(new Set<string>());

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
            <div className="prose-page space-y-4 py-6">
              <h2 className="text-2xl">No diagrams yet.</h2>
              <p className="text-text-2">This notebook has notes but no topics were found in them. Add more detail on the Notes tab and Linkly will draw them.</p>
              <ButtonLink href={`/nb/${nb.id}/notes`}>Open notes</ButtonLink>
            </div>
          ) : (
            <div className="grid gap-10 lg:grid-cols-[11rem_1fr]">
              <nav aria-label="Topics" className="ui hidden text-[0.8125rem] lg:block">
                <div className="label mb-2">Contents</div>
                <ol className="sticky top-6 space-y-1.5">
                  {nb.maps.map((m, i) => (
                    <li key={m.id} className="flex gap-2">
                      <span className="tabular-nums text-muted">{i + 1}</span>
                      <a href={`#fig-${m.id}`} className="text-text-2 hover:text-text hover:underline">
                        {m.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
              <div className="min-w-0 space-y-14">
                {nb.maps.map((m, i) => (
                  <Figure key={m.id} nb={nb} map={m} n={i + 1} drawing={drawing === m.id} onDraw={(k) => void draw(m, k)} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
