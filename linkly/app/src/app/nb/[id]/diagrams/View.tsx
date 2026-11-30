"use client";
import { useRouteParams } from "@/lib/route-params";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { NotebookHeader, NotebookMissing } from "@/components/NotebookHeader";
import { DiagramView } from "@/components/learn/DiagramView";
import { useToast } from "@/components/Toast";
import { Button, Spinner } from "@/components/ui";
import { callAi } from "@/lib/ai/client";
import { diagramCurrent, diagramStamp, finishDiagram, KIND_LABEL, topicDiagram, type DiagramKind } from "@/lib/diagram";
import { fitScene } from "@/components/art/scenes";
import { diagramInput, sketchInput } from "@/lib/lesson";
import { studyText, updateMap } from "@/lib/notebook";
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
      <div className="flex flex-wrap items-start gap-3 p-5 pb-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-surface-2 font-display text-base font-medium">{n}</span>
        <div className="min-w-[9rem] flex-1">
          <h2 id={`fig-h-${map.id}`} className="break-words text-[1.125rem] leading-tight sm:text-[1.5rem]">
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
            className="h-10 w-[6.25rem] rounded-pill border border-transparent bg-surface-2 px-3 text-[0.8125rem] font-medium focus:border-ink"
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
      <div className="ui grid grid-cols-3 gap-2 p-4 pt-1 sm:p-5 sm:pt-1">
        {[
          { href: `/nb/${nb.id}/learn/${map.id}`, label: "Listen", icon: Volume2 },
          { href: `/session?mode=explain&nb=${nb.id}&map=${map.id}`, label: "Explain", icon: PenLine },
          { href: `/session?nb=${nb.id}&map=${map.id}`, label: "Quiz", icon: Repeat },
        ].map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className={cn("flex h-10 items-center justify-center gap-2 rounded-pill px-5 text-[0.9375rem] font-medium transition-colors active:scale-[0.98]", label === "Quiz" ? "bg-ink text-on-primary" : "bg-surface-2 hover:bg-surface-3")}>
            <Icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        ))}
      </div>
      <Link href={`/nb/${nb.id}/map/${map.id}`} className="ui block border-t border-border py-3 text-center text-[0.8125rem] text-text-2 hover:text-text">
        Edit ideas and connections
      </Link>
    </section>
  );
}

/** No diagrams: they are on their way, or the student can ask for them. */
function DiagramsEmpty({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const queued = nb.pending?.includes("maps");
  return (
    <div className="sheet flex flex-col items-center gap-3 p-8 text-center" role="status">
      {queued ? (
        <>
          <Spinner className="size-6" />
          <h2 className="text-[1.25rem]">Drawing your diagrams…</h2>
          <p className="max-w-sm text-text-2">Linkly is working out how the ideas in your notes connect. You can read the notes or practise meanwhile.</p>
        </>
      ) : (
        <>
          <h2 className="text-[1.25rem]">No diagrams yet</h2>
          <p className="max-w-sm text-text-2">Diagrams show how the ideas in your notes connect: what causes what, what is part of what.</p>
          <Button onClick={() => updateNotebook(nb.id, (cur) => ({ ...cur, pending: [...new Set([...(cur.pending ?? []), "maps" as const])] }))} disabled={studyText(nb).trim().length < 20}>
            Draw diagrams from my notes
          </Button>
        </>
      )}
    </div>
  );
}

export default function NotebookPage() {
  const { id } = useRouteParams();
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
        const raw = await callAi("diagram", { ...diagramInput(cur, map), prefer });
        // Checked against the topic's own ideas and connections; a drawing that can't show its template isn't kept.
        const d = finishDiagram(map, raw);
        if (!d) {
          if (prefer !== "auto") toast(`Couldn't draw this one as ${KIND_LABEL[prefer].toLowerCase()}. Try another form.`, "bad");
          // Remember the attempt so the page doesn't keep asking; the drawing built from the connections stays.
          updateNotebook(id, (n) => updateMap(n, map.id, (m) => ({ ...m, lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), diagram: undefined, diagramFor: diagramStamp(m) } })));
          return;
        }
        updateNotebook(id, (n) => updateMap(n, map.id, (m) => ({ ...m, lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), diagram: d, diagramFor: diagramStamp(m) } })));
        // The AI judged that a picture of the real thing teaches this best: draw one too, unless the app has one.
        if (raw.draw && !map.lesson?.sketch && !fitScene(d.title, d.items)) void drawPicture(map);
      } catch (e) {
        // The drawing built from the connections stays; say so only when the student asked for a form.
        if (prefer !== "auto") toast(e instanceof Error ? e.message : "Couldn't redraw that. Try again.", "bad");
      } finally {
        setDrawing((x) => (x === map.id ? null : x));
      }
    },
    [getNotebook, id, updateNotebook, toast, drawPicture],
  );

  // Each topic gets a considered drawing once; until it arrives the page shows one built from the connections.
  useEffect(() => {
    if (!nb || drawing) return;
    // Drawn once per version of the ideas: a topic whose ideas changed is drawn again.
    const next = nb.maps.find((m) => m.concepts.length >= 2 && !asked.current.has(`${m.id}:${diagramStamp(m)}`) && !diagramCurrent(m) && m.lesson?.diagramFor !== diagramStamp(m));
    if (!next) return;
    asked.current.add(`${next.id}:${diagramStamp(next)}`);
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
            <DiagramsEmpty nb={nb} />
          ) : (
            <div className="space-y-4">
              {nb.maps.length > 1 && (
                <nav aria-label="Topics" className="ui flex flex-wrap gap-2">
                  {nb.maps.map((m, i) => (
                    <a key={m.id} href={`#fig-${m.id}`} className="flex min-h-10 max-w-full items-center gap-1.5 rounded-pill border border-border bg-surface px-4 py-2 text-[0.875rem] font-medium leading-tight hover:bg-surface-2">
                      <span className="tabular-nums text-muted">{i + 1}</span>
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
