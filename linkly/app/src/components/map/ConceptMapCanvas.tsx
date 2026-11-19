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

/** React Flow arrow markers need a real color, not a CSS variable. */
function lineHex(): string {
  if (typeof document === "undefined") return "#1b1b19";
  return getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#1b1b19";
}
import { cn } from "@/lib/util";

type ConceptData = { label: string; level: MasteryLevel; mastery: number; pending: boolean; focus: boolean; unlinked: boolean; ghostOnly: boolean };
type LinkData = { label: string; level: MasteryLevel; due: boolean; ghost: boolean; selected: boolean; color: string };

const DOT: Record<MasteryLevel, { fill: string; stroke: string }> = {
  strong: { fill: "var(--ink)", stroke: "var(--ink)" },
  learning: { fill: "var(--surface-3)", stroke: "var(--ink)" },
  weak: { fill: "var(--surface)", stroke: "var(--ink)" },
  new: { fill: "var(--surface)", stroke: "var(--muted)" },
};

/** A concept: status dot + name. */
const ConceptNode = memo(function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const dot = DOT[data.level];
  const dashed = data.ghostOnly || data.unlinked;
  const status = data.ghostOnly ? "to explain" : data.unlinked ? "not connected" : LEVEL_LABELS[data.level].toLowerCase();
  return (
    <div
      className={cn(
        "ui relative flex min-w-28 max-w-56 items-center gap-2.5 rounded-[3px] border bg-surface py-2 pl-2.5 pr-3.5",
        selected ? "border-ink outline outline-1 outline-ink" : "border-ink",
        data.pending && "outline-2 outline-dashed outline-ink outline-offset-4",
        data.focus && "outline-2 outline-ink outline-offset-4",
      )}
    >
      {(["Top", "Right", "Bottom", "Left"] as const).map((p) => (
        <Handle key={p} id={p} type="source" position={Position[p]} />
      ))}
      <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden className="shrink-0">
        <circle cx="9" cy="9" r="7" fill={dashed ? "var(--surface)" : dot.fill} stroke={dashed ? "var(--muted)" : dot.stroke} strokeWidth="1.5" strokeDasharray={dashed ? "3 2.5" : undefined} />
      </svg>
      <div className="min-w-0">
        <div className="text-[0.875rem] font-medium leading-tight">{data.label}</div>
        <div className="text-[0.6875rem] text-text-2">{status}</div>
      </div>
    </div>
  );
});

const LinkEdge = memo(function LinkEdge(props: EdgeProps<Edge<LinkData>>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props;
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const color = data?.color ?? "var(--ink)";
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: color,
          strokeWidth: data?.selected ? 2.5 : 1.25,
          strokeLinecap: "round",
          strokeOpacity: 1,
          strokeDasharray: data?.ghost ? "6 5" : data?.due ? "1.5 5" : undefined,
        }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className={cn(
            "ui nodrag nopan pointer-events-auto absolute cursor-pointer rounded-[2px] border bg-bg px-1.5 py-px text-[0.6875rem] leading-snug",
            data?.ghost ? "border-dashed text-text-2" : "text-text",
            data?.selected && "bg-text text-bg",
          )}
          style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)`, borderColor: color }}
        >
          {data?.ghost ? `${data.label}?` : data?.label}
          {data?.due && !data.ghost ? <span className="ml-1 text-muted">(due)</span> : null}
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
      // Boxes are about 180 x 56: compare the gaps between their edges, not their centers.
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
        markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: lineHex() },
        data: { label: linkVerb(l.type), level: linkLevel(l, now), due: isDue(l.card, now), ghost, selected: l.id === selectedLinkId, color: linkLine(l.type).color },
        ariaLabel: ghost ? `Suggested link: ${linkVerb(l.type)}. Not explained yet` : `Link: ${linkVerb(l.type)}. ${LEVEL_LABELS[linkLevel(l, now)]}`,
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

  const onNodesChange = useCallback((changes: NodeChange<Node<ConceptData>>[]) => setNodes((ns) => applyNodeChanges(changes, ns)), []);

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
      connectionLineStyle={{ stroke: "var(--ink)", strokeWidth: 1.25, strokeDasharray: "6 4" }}
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className={cn(linkMode && "cursor-crosshair")}
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="var(--border-strong)" />
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap position="bottom-right" pannable zoomable className="!hidden md:!block" nodeColor={() => "var(--ink)"} maskColor="rgba(17,20,24,0.05)" />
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
