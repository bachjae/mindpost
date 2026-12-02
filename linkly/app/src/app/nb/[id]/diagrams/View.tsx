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
import { Network, PenLine, Repeat, Shapes, Volume2 } from "lucide-react";

const REDRAW: DiagramKind[] = ["process", "cycle", "cause_effect", "hierarchy", "compare", "timeline", "graph", "formula"];

function Figure({
  nb,
  map,
  n,
  drawing,
  sketching,
  onDraw,
  onSketch,
}: {
  nb: Notebook;
  map: ConceptMap;
  n: number;
  drawing: boolean;
  sketching: boolean;
  onDraw: (prefer: DiagramKind | "auto") => void;
  onSketch: () => void;
}) {
  const diagram = topicDiagram(map);
  const [nonce, setNonce] = useState(0);
  const due = map.links.filter((l) => !isGhost(l) && isDue(l.card)).length;

  return (
    <section id={`fig-${map.id}`} aria-labelledby={`fig-h-${map.id}`} className="sheet scroll-mt-20 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-border/70 px-5 py-4">
        <span className="mono flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-[0.75rem] font-semibold text-text-2">
          {String(n).padStart(2, "0")}
        </span>
        <div className="min-w-[9rem] flex-1">
          <h2 id={`fig-h-${map.id}`} className="break-words text-[1.125rem] font-bold tracking-[-0.02em] text-text sm:text-[1.3125rem]">
            {map.title}
          </h2>
          <p className="ui mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.75rem] font-medium text-muted" role="status">
            {drawing ? (
              <span className="inline-flex items-center gap-1.5 text-[var(--accent-text,var(--text-2))]">
                <Spinner className="size-3" /> Redrawing…
              </span>
            ) : (
              <>
                <span className="text-text-2">{KIND_LABEL[diagram.kind]}</span>
                <span>·</span>
                <span className="mono">{map.concepts.length} ideas</span>
                {due > 0 && (
                  <>
                    <span>·</span>
                    <span className="mono text-[var(--accent-text,var(--text))]">{due} due</span>
                  </>
                )}
              </>
            )}
          </p>
        </div>

        <label className="ui shrink-0">
          <span className="sr-only">Draw {map.title} as</span>
          <select
            value=""
            disabled={drawing}
            onChange={(e) => {
              if (!e.target.value) return;
              setNonce((x) => x + 1);
              onDraw(e.target.value as DiagramKind | "auto");
            }}
            className="h-9 rounded-lg border border-border bg-surface-2 px-3 text-[0.8125rem] font-medium text-text transition-colors hover:border-border-strong focus:border-[var(--accent,var(--ink))] focus:outline-none disabled:opacity-50"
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

      <div className={cn("p-3.5 transition-opacity sm:p-5", drawing && "opacity-50")}>
        <DiagramView
          diagram={diagram}
          titled={false}
          sketch={map.lesson?.sketch}
          onSketch={onSketch}
          sketching={sketching}
          diagramNonce={nonce}
        />
      </div>

      <div className="ui flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-surface-2/30 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { href: `/nb/${nb.id}/learn/${map.id}`, label: "Listen", icon: Volume2, primary: false },
            { href: `/session?mode=explain&nb=${nb.id}&map=${map.id}`, label: "Explain", icon: PenLine, primary: false },
            { href: `/session?nb=${nb.id}&map=${map.id}`, label: "Quiz", icon: Repeat, primary: true },
          ].map(({ href, label, icon: Icon, primary }) => (
            <Link
              key={label}
              href={href}
              className={cn(
                "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-[0.8125rem] font-semibold transition-all active:scale-[0.98]",
                primary
                  ? "btn-accent"
                  : "border border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2 hover:text-text",
              )}
            >
              <Icon className="size-3.5" strokeWidth={2} aria-hidden />
              {label}
            </Link>
          ))}
        </div>

        <Link
          href={`/nb/${nb.id}/map/${map.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[0.8125rem] font-medium text-text-2 transition-colors hover:bg-surface-2 hover:text-text"
        >
          <Network className="size-3.5 text-muted" strokeWidth={1.75} aria-hidden />
          Edit ideas and connections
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
    <div className="card-hue flex flex-col items-center gap-3 p-8 text-center sm:p-10" role="status">
      {queued ? (
        <>
          <Spinner className="size-6 text-[var(--accent-text,currentColor)]" />
          <h2 className="text-[1.25rem] font-bold tracking-[-0.02em]">Drawing your diagrams…</h2>
          <p className="max-w-sm text-[0.9375rem] text-text-2">
            Linkly is mapping how the ideas in your notes connect. You can read the notes or practise meanwhile.
          </p>
        </>
      ) : (
        <>
          <span className="emblem-hue flex size-12 items-center justify-center rounded-2xl">
            <Shapes className="size-6" strokeWidth={1.75} aria-hidden />
          </span>
          <h2 className="text-[1.25rem] font-bold tracking-[-0.02em]">No diagrams yet</h2>
          <p className="max-w-sm text-[0.9375rem] text-text-2">
            Diagrams map how the ideas in your notes connect: processes, cycles, hierarchies, and cause-and-effect chains.
          </p>
          <Button
            onClick={() =>
              updateNotebook(nb.id, (cur) => ({ ...cur, pending: [...new Set([...(cur.pending ?? []), "maps" as const])] }))
            }
            disabled={studyText(nb).trim().length < 20}
            className="btn-accent mt-1"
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
            <div className="space-y-5">
              {nb.maps.length > 1 && (
                <nav aria-label="Topics" className="ui flex flex-wrap gap-1.5">
                  {nb.maps.map((m, i) => (
                    <a
                      key={m.id}
                      href={`#fig-${m.id}`}
                      className="inline-flex h-9 max-w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[0.8125rem] font-medium text-text-2 transition-colors hover:border-border-strong hover:bg-surface-2 hover:text-text"
                    >
                      <span className="mono text-[0.6875rem] text-muted">{String(i + 1).padStart(2, "0")}</span>
                      <span className="truncate">{m.title}</span>
                    </a>
                  ))}
                </nav>
              )}
              {nb.maps.map((m, i) => (
                <Figure
                  key={m.id}
                  nb={nb}
                  map={m}
                  n={i + 1}
                  drawing={drawing === m.id}
                  sketching={sketching === m.id}
                  onDraw={(k) => void draw(m, k)}
                  onSketch={() => void drawPicture(m)}
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </AppShell>
  );
}
