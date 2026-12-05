"use client";
import "@xyflow/react/dist/style.css";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  applyNodeChanges,
  ConnectionMode,
  MarkerType,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type EdgeProps,
  type NodeChange,
  type Connection,
} from "@xyflow/react";
import type { ConceptMap } from "@/lib/types";
import { isGhost, linkVerb } from "@/lib/types";
import { conceptLevel, conceptMastery, isDue, linkLevel, LEVEL_LABELS, type MasteryLevel } from "@/lib/srs";
import { linkLine } from "@/lib/lines";
import { cn } from "@/lib/util";

/** React Flow arrow markers need a real color, not a CSS variable. */
function lineHex(): string {
  if (typeof document === "undefined") return "#7c66dc";
  return (
    getComputedStyle(document.documentElement).getPropertyValue("--text-2").trim() ||
    getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() ||
    "#7c66dc"
  );
}

type ConceptData = {
  label: string;
  level: MasteryLevel;
  mastery: number;
  pending: boolean;
  focus: boolean;
  unlinked: boolean;
  ghostOnly: boolean;
};
type LinkData = {
  label: string;
  level: MasteryLevel;
  due: boolean;
  ghost: boolean;
  selected: boolean;
  color: string;
};

const DOT_COLOR: Record<MasteryLevel, string> = {
  strong: "var(--good)",
  learning: "var(--warn)",
  weak: "var(--bad)",
  new: "var(--muted)",
};

/** Precision graph node: mastery status indicator + tight-tracked concept label. */
const ConceptNode = memo(function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const dotColor = DOT_COLOR[data.level];
  const dashed = data.ghostOnly || data.unlinked;
  const status = data.ghostOnly ? "to explain" : data.unlinked ? "not connected" : LEVEL_LABELS[data.level].toLowerCase();

  return (
    <div
      className={cn(
        "ui relative flex min-w-32 max-w-60 items-center gap-2.5 rounded-xl border bg-surface/95 py-2.5 pl-3 pr-3.5 shadow-sm backdrop-blur-sm transition-all",
        selected
          ? "border-[var(--accent,var(--ink))] ring-2 ring-[var(--accent-soft,rgba(124,102,220,0.28))]"
          : dashed
            ? "border-dashed border-border-strong"
            : "border-border-strong/75 hover:border-border-strong",
        data.pending && "ring-2 ring-[var(--accent,var(--ink))] border-dashed border-[var(--accent,var(--ink))]",
        data.focus && "ring-2 ring-[var(--accent,var(--ink))] border-[var(--accent,var(--ink))]",
      )}
    >
      {(["Top", "Right", "Bottom", "Left"] as const).map((p) => (
        <Handle key={p} id={p} type="source" position={Position[p]} />
      ))}
      <span
        aria-hidden
        className={cn("size-2.5 shrink-0 rounded-full", dashed && "border border-dashed border-muted bg-transparent")}
        style={dashed ? undefined : { background: dotColor }}
      />
      <div className="min-w-0">
        <div className="text-[0.875rem] font-semibold leading-tight text-text">{data.label}</div>
        <div className="mono mt-0.5 text-[0.8125rem] text-muted">{status}</div>
      </div>
    </div>
  );
});

const LinkEdge = memo(function LinkEdge(props: EdgeProps<Edge<LinkData>>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props;
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const color = data?.selected ? "var(--accent, var(--ink))" : (data?.color ?? "var(--text-2)");

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: color,
          strokeWidth: data?.selected ? 2.5 : 1.5,
          strokeLinecap: "round",
          strokeOpacity: data?.ghost ? 0.75 : 1,
          strokeDasharray: data?.ghost ? "6 5" : data?.due ? "2 5" : undefined,
        }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className={cn(
            "ui nodrag nopan pointer-events-auto absolute cursor-pointer rounded-md border px-2 py-0.5 text-[0.8125rem] font-medium leading-snug shadow-2xs transition-colors",
            data?.selected
              ? "border-[var(--accent,var(--ink))] bg-[var(--accent,var(--ink))] text-[var(--on-accent,var(--on-primary))]"
              : data?.ghost
                ? "border-dashed border-border-strong bg-surface/90 text-text-2 hover:text-text"
                : "border-border-strong/70 bg-surface/95 text-text hover:border-border-strong",
          )}
          style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
        >
          {data?.ghost ? `${data.label}?` : data?.label}
          {data?.due && !data.ghost ? <span className="mono ml-1 text-[0.8125rem] opacity-75">(due)</span> : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
});

const nodeTypes = { concept: ConceptNode };
const edgeTypes = { link: LinkEdge };

export interface CanvasProps {
  map: ConceptMap;
  selectedLinkId?: string | null;
  focusConceptId?: string | null;
  linkMode: boolean;
  onConnect: (source: string, target: string) => void;
  onSelectLink: (linkId: string) => void;
  onMoveConcept: (id: string, x: number, y: number) => void;
  onEditConcept: (id: string) => void;
  onPaneClick?: () => void;
}

function Canvas(props: CanvasProps) {
  const { map, selectedLinkId, focusConceptId, linkMode, onConnect, onSelectLink, onMoveConcept, onEditConcept, onPaneClick } = props;
  const [pendingSource, setPendingSource] = useState<string | null>(null);
  const flow = useReactFlow();

  const derived = useMemo<Node<ConceptData>[]>(() => {
    const now = new Date();
    const linked = new Set(map.links.filter((l) => !isGhost(l)).flatMap((l) => [l.source, l.target]));
    const ghosted = new Set(map.links.filter(isGhost).flatMap((l) => [l.source, l.target]));
    return map.concepts.map((c) => ({
      id: c.id,
      type: "concept",
      position: { x: c.x, y: c.y },
      data: {
        label: c.label,
        level: conceptLevel(map, c.id, now),
        mastery: conceptMastery(map, c.id, now),
        pending: pendingSource === c.id,
        focus: focusConceptId === c.id,
        unlinked: !linked.has(c.id),
        ghostOnly: !linked.has(c.id) && ghosted.has(c.id),
      },
      ariaLabel: `${c.label}. ${linked.has(c.id) ? LEVEL_LABELS[conceptLevel(map, c.id, now)] : ghosted.has(c.id) ? "Links to explain" : "Not connected yet"}`,
    }));
  }, [map, pendingSource, focusConceptId]);

  const [nodes, setNodes] = useState<Node<ConceptData>[]>(derived);
  // Keep local nodes in sync with the stored map, but keep in-progress drags smooth.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync derived props into local React Flow state
    setNodes((cur) => derived.map((d) => ({ ...d, selected: cur.find((c) => c.id === d.id)?.selected ?? false })));
  }, [derived]);

  const edges = useMemo<Edge<LinkData>[]>(() => {
    const now = new Date();
    const at = new Map(map.concepts.map((c) => [c.id, c]));
    return map.links.map((l) => {
      const ghost = isGhost(l);
      // Join the sides that face each other, so the curve (and its label) runs between the boxes.
      const a = at.get(l.source);
      const b = at.get(l.target);
      const dx = a && b ? b.x - a.x : 0;
      const dy = a && b ? b.y - a.y : 1;
      const across = Math.abs(dx) - 180 > Math.abs(dy) - 56;
      const sourceHandle = across ? (dx > 0 ? "Right" : "Left") : dy > 0 ? "Bottom" : "Top";
      const targetHandle = across ? (dx > 0 ? "Left" : "Right") : dy > 0 ? "Top" : "Bottom";
      return {
        id: l.id,
        source: l.source,
        target: l.target,
        sourceHandle,
        targetHandle,
        type: "link",
        markerEnd: { type: MarkerType.ArrowClosed, width: 15, height: 15, color: lineHex() },
        data: {
          label: linkVerb(l.type),
          level: linkLevel(l, now),
          due: isDue(l.card, now),
          ghost,
          selected: l.id === selectedLinkId,
          color: linkLine(l.type).color,
        },
        ariaLabel: ghost
          ? `Suggested link: ${linkVerb(l.type)}. Not explained yet`
          : `Link: ${linkVerb(l.type)}. ${LEVEL_LABELS[linkLevel(l, now)]}`,
      };
    });
  }, [map, selectedLinkId]);

  useEffect(() => {
    if (!focusConceptId) return;
    const c = map.concepts.find((x) => x.id === focusConceptId);
    if (c) setTimeout(() => flow.setCenter(c.x + 80, c.y + 30, { zoom: 1.2, duration: 500 }), 50);
  }, [focusConceptId, map.concepts, flow]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leaving link mode clears the pending pick
    if (!linkMode) setPendingSource(null);
  }, [linkMode]);

  const onNodesChange = useCallback(
    (changes: NodeChange<Node<ConceptData>>[]) => setNodes((ns) => applyNodeChanges(changes, ns)),
    [],
  );

  const handleConnect = useCallback(
    (c: Connection) => {
      if (c.source && c.target && c.source !== c.target) onConnect(c.source, c.target);
    },
    [onConnect],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onConnect={handleConnect}
      connectionMode={ConnectionMode.Loose}
      onNodeDragStop={(_, n) => onMoveConcept(n.id, Math.round(n.position.x), Math.round(n.position.y))}
      onNodeClick={(_, n) => {
        if (!linkMode) return;
        if (!pendingSource) setPendingSource(n.id);
        else if (pendingSource !== n.id) {
          onConnect(pendingSource, n.id);
          setPendingSource(null);
        }
      }}
      onNodeDoubleClick={(_, n) => onEditConcept(n.id)}
      onEdgeClick={(_, e) => onSelectLink(e.id)}
      onPaneClick={() => {
        setPendingSource(null);
        onPaneClick?.();
      }}
      fitView
      fitViewOptions={{ padding: 0.25, maxZoom: 1.2 }}
      minZoom={0.25}
      maxZoom={2}
      connectionLineStyle={{ stroke: "var(--accent, var(--ink))", strokeWidth: 1.5, strokeDasharray: "6 4" }}
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className={cn(linkMode && "cursor-crosshair")}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1.25} color="var(--border-strong)" />
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap
        position="bottom-right"
        pannable
        zoomable
        className="!hidden md:!block"
        nodeColor={() => "var(--accent, var(--ink))"}
        maskColor="rgba(15, 18, 28, 0.08)"
      />
    </ReactFlow>
  );
}

export function ConceptMapCanvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
