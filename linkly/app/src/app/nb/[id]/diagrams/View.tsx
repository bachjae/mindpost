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
import { Art3D, hueFor } from "@/components/Art3D";

const REDRAW: DiagramKind[] = ["process", "cycle", "cause_effect", "hierarchy", "compare", "timeline", "graph", "formula"];

/** Rem of a wide window that isn't the drawing: the notebook's header, the panel's edges and toolbar, the actions, the page's foot. */
const CHROME = 23;
const TOPICS_ROW = 3.25;

/** A few short names go in a row above the figure; more than that, and on phones, they are a menu in its toolbar. */
const topicsRow = (nb: Notebook) => nb.maps.length > 1 && nb.maps.reduce((w, m) => w + m.title.length + 5, 0) <= 100;

function Figure({
  nb,
  map,
  drawing,
  sketching,
  onTopic,
  onDraw,
  onSketch,
}: {
  nb: Notebook;
  map: ConceptMap;
  drawing: boolean;
  sketching: boolean;
  onTopic: (mapId: string) => void;
  onDraw: (prefer: DiagramKind | "auto") => void;
  onSketch: () => void;
}) {
  const diagram = topicDiagram(map);
  const [nonce, setNonce] = useState(0);
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card)).length;
  const several = nb.maps.length > 1;
  const row = topicsRow(nb);
  const quiet = "inline-flex h-10 items-center rounded-full px-3.5 text-text-2 transition-colors hover:bg-[var(--track)] hover:text-text";

  return (
    <section id={`fig-${map.id}`} aria-labelledby={`fig-h-${map.id}`}>
      <div data-hue={hueFor(nb)} className={cn("lens page rounded-[1.75rem] p-4 transition-opacity sm:p-5", drawing && "opacity-50")}>
        <DiagramView
          diagram={diagram}
          titled={false}
          sketch={map.lesson?.sketch}
          onSketch={onSketch}
          sketching={sketching}
          diagramNonce={nonce}
          chrome={row ? CHROME + TOPICS_ROW : CHROME}
          heading={
            <div className={cn("flex sm:pl-1", several && !row ? "flex-col sm:flex-row sm:items-center sm:gap-3 sm:pl-0" : "flex-col")}>
              {/* With several topics the row above (a menu on a phone) already says which one this is. */}
              <h2 id={`fig-h-${map.id}`} className={cn("serif break-words text-[1.375rem] leading-tight", several && "sr-only")}>
                {map.title}
              </h2>
              {several && (
                <select value={map.id} onChange={(e) => onTopic(e.target.value)} aria-label="Topic" className={cn("pick w-full max-w-64 truncate max-sm:mb-1", row && "sm:hidden")}>
                  {nb.maps.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              )}
              <p className="shrink-0 text-[0.875rem] leading-tight text-text-2" role="status">
                {drawing ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Spinner className="size-3" /> Redrawing…
                  </span>
                ) : (
                  <>
                    {KIND_LABEL[diagram.kind]}
                    {due > 0 && `, ${due} due`}
                  </>
                )}
              </p>
            </div>
          }
          tools={
            <label className="ui">
              <span className="sr-only">Draw {map.title} as</span>
              <select
                value=""
                disabled={drawing}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setNonce((x) => x + 1);
                  onDraw(e.target.value as DiagramKind | "auto");
                }}
                className="pick w-28 disabled:opacity-50"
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
          }
        />
      </div>

      <div className="mt-3 flex items-center gap-1 text-[0.9375rem]">
        <Link href={`/session?nb=${nb.id}&map=${map.id}`} className="mr-2 inline-flex h-10 items-center rounded-full bg-primary px-6 font-medium text-on-primary hover:bg-primary-hover">
          Quiz
        </Link>
        <Link href={`/session?mode=explain&nb=${nb.id}&map=${map.id}`} className={quiet}>
          Explain
        </Link>
        <Link href={`/nb/${nb.id}/learn/${map.id}`} className={quiet}>
          Listen
        </Link>
        <Link href={`/nb/${nb.id}/map/${map.id}`} aria-label="Edit ideas and connections" title="Edit ideas and connections" className={cn(quiet, "ml-auto")}>
          Edit
        </Link>
      </div>
    </section>
  );
}

/** No diagrams: they are on their way, or the student can ask for them. */
function DiagramsEmpty({ nb }: { nb: Notebook }) {
  const { updateNotebook } = useLinkly();
  const queued = nb.pending?.includes("maps");
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
      {queued ? (
        <>
          <Spinner className="size-6 text-[var(--accent-text,currentColor)]" />
          <h2 className="serif text-[1.75rem]">Drawing your diagrams…</h2>
          <p className="max-w-sm text-[0.9375rem] text-text-2">
            Stickwell is mapping how the ideas in your notes connect. You can read the notes or practise meanwhile.
          </p>
        </>
      ) : (
        <>
          <Art3D name="diagram" className="size-40" />
          <h2 className="serif text-[1.75rem]">No diagrams yet</h2>
          <p className="max-w-sm text-[0.9375rem] text-text-2">
            Diagrams map how the ideas in your notes connect: processes, cycles, hierarchies, and cause-and-effect chains.
          </p>
          <Button
            onClick={() =>
              updateNotebook(nb.id, (cur) => ({ ...cur, pending: [...new Set([...(cur.pending ?? []), "maps" as const])] }))
            }
            disabled={studyText(nb).trim().length < 20}
            className="mt-1 h-12 rounded-full px-7"
          >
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
  const [topic, setTopic] = useState<string | null>(null);
  const asked = useRef(new Set<string>());
  const toast = useToast();

  const drawPicture = useCallback(
    async (map: ConceptMap) => {
      const cur = getNotebook(id);
      if (!cur) return;
      setSketching(map.id);
      try {
        const sk = await callAi("sketch", sketchInput(cur, map));
        updateNotebook(id, (n) =>
          updateMap(n, map.id, (m) => ({
            ...m,
            lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), sketch: sk },
          })),
        );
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
          updateNotebook(id, (n) =>
            updateMap(n, map.id, (m) => ({
              ...m,
              lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), diagram: undefined, diagramFor: diagramStamp(m) },
            })),
          );
          return;
        }
        updateNotebook(id, (n) =>
          updateMap(n, map.id, (m) => ({
            ...m,
            lesson: { ...(m.lesson ?? { createdAt: new Date().toISOString() }), diagram: d, diagramFor: diagramStamp(m) },
          })),
        );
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
    const next = nb.maps.find(
      (m) =>
        m.concepts.length >= 2 &&
        !asked.current.has(`${m.id}:${diagramStamp(m)}`) &&
        !diagramCurrent(m) &&
        m.lesson?.diagramFor !== diagramStamp(m),
    );
    if (!next) return;
    asked.current.add(`${next.id}:${diagramStamp(next)}`);
    void draw(next, "auto");
  }, [nb, drawing, draw]);

  // One topic at a time; the address remembers which.
  useEffect(() => {
    const read = () => setTopic(window.location.hash.replace(/^#fig-/, "") || null);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const show = (mapId: string) => {
    setTopic(mapId);
    window.history.replaceState(window.history.state, "", `#fig-${mapId}`);
  };
  const map = nb?.maps.find((m) => m.id === topic) ?? nb?.maps[0];

  return (
    <AppShell>
      {ready && !nb ? (
        <NotebookMissing />
      ) : nb ? (
        <>
          <NotebookHeader nb={nb} practise={false} />
          {nb.maps.length === 0 ? (
            <DiagramsEmpty nb={nb} />
          ) : (
            <>
              {topicsRow(nb) && (
                <nav aria-label="Topics" className="-mt-2 mb-3 hidden flex-wrap gap-1 sm:flex">
                  {nb.maps.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-current={m.id === map?.id ? "true" : undefined}
                      onClick={() => show(m.id)}
                      className={cn(
                        "inline-flex h-10 max-w-full items-center rounded-full px-4 text-[0.9375rem] transition-colors",
                        m.id === map?.id ? "bg-[var(--track)] font-semibold text-text" : "text-text-2 hover:bg-[var(--track)] hover:text-text",
                      )}
                    >
                      <span className="truncate">{m.title}</span>
                    </button>
                  ))}
                </nav>
              )}
              {map && (
                <Figure
                  key={map.id}
                  nb={nb}
                  map={map}
                  drawing={drawing === map.id}
                  sketching={sketching === map.id}
                  onTopic={show}
                  onDraw={(k) => void draw(map, k)}
                  onSketch={() => void drawPicture(map)}
                />
              )}
            </>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
