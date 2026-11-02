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
function lineHex(type: Parameters<typeof linkLine>[0]): string {
  const name = linkLine(type).name;
  return name.startsWith("Cause") ? "#e23b2e" : name.startsWith("Structure") ? "#1f5fd1" : name.startsWith("Trend") ? "#c99600" : "#12945a";
}
import { cn } from "@/lib/util";

type ConceptData = { label: string; level: MasteryLevel; mastery: number; pending: boolean; focus: boolean; unlinked: boolean; ghostOnly: boolean };
type LinkData = { label: string; level: MasteryLevel; due: boolean; ghost: boolean; selected: boolean; color: string };

const DOT: Record<MasteryLevel, { fill: string; stroke: string }> = {
  strong: { fill: "var(--line-green)", stroke: "var(--ink)" },
  learning: { fill: "var(--surface)", stroke: "var(--ink)" },
  weak: { fill: "var(--surface)", stroke: "var(--coral)" },
  new: { fill: "var(--surface)", stroke: "var(--muted)" },
};

/** A concept as a station sign: status dot + name. */
const ConceptNode = memo(function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const dot = DOT[data.level];
  const dashed = data.ghostOnly || data.unlinked;
  const status = data.ghostOnly ? "to explain" : data.unlinked ? "not connected" : LEVEL_LABELS[data.level].toLowerCase();
  return (
    <div
      className={cn(
        "relative flex min-w-28 max-w-56 items-center gap-2.5 rounded-md border-[3px] bg-surface py-2 pl-2.5 pr-3.5",
        selected ? "border-primary" : "border-ink",
        data.pending && "outline-4 outline-dashed outline-primary outline-offset-4",
        data.focus && "outline-4 outline-line-yellow outline-offset-4",
      )}
    >
      {(["Top", "Right", "Bottom", "Left"] as const).map((p) => (
        <Handle key={p} id={p} type="source" position={Position[p]} />
      ))}
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="shrink-0">
        <circle cx="9" cy="9" r="6.5" fill={dashed ? "var(--surface)" : dot.fill} stroke={data.ghostOnly ? "var(--primary)" : dashed ? "var(--muted)" : dot.stroke} strokeWidth="3" strokeDasharray={dashed ? "3 2.5" : undefined} />
      </svg>
      <div className="min-w-0">
        <div className="text-[15px] font-extrabold leading-tight">{data.label}</div>
        <div className="font-mono text-[10px] font-bold uppercase tracking-wide text-text-2">{status}</div>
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
          strokeWidth: data?.selected ? 9 : 6,
          strokeLinecap: "round",
          strokeOpacity: data?.ghost ? 0.75 : 1,
          strokeDasharray: data?.ghost ? "10 9" : data?.due ? "2 9" : undefined,
        }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className={cn(
            "nodrag nopan pointer-events-auto absolute cursor-pointer rounded-sm border-2 bg-surface px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-snug tracking-wide",
            data?.ghost ? "border-dashed text-text-2" : "text-text",
            data?.selected && "bg-ink text-bg",
          )}
          style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)`, borderColor: color }}
        >
          {data?.ghost ? `${data.label}?` : data?.label}
          {data?.due && !data.ghost ? <span className="ml-1 text-amber">(fading)</span> : null}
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
        markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12, color: lineHex(l.type) },
        data: { label: linkVerb(l.type), level: linkLevel(l, now), due: isDue(l.card, now), ghost, selected: l.id === selectedLinkId, color: linkLine(l.type).color },
        ariaLabel: ghost ? `Lin's suggested link: ${linkVerb(l.type)}. Not explained yet` : `Link: ${linkVerb(l.type)}. ${LEVEL_LABELS[linkLevel(l, now)]}`,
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
      connectionLineStyle={{ stroke: "var(--primary)", strokeWidth: 2.5, strokeDasharray: "6 4" }}
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className={cn(linkMode && "cursor-crosshair")}
    >
      <Background variant={BackgroundVariant.Lines} gap={24} lineWidth={1} color="var(--surface-2)" />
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
