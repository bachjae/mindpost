"use client";
import "@xyflow/react/dist/style.css";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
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
import { linkVerb } from "@/lib/types";
import { conceptLevel, conceptMastery, isDue, linkLevel, LEVEL_COLORS, LEVEL_LABELS, type MasteryLevel } from "@/lib/srs";
import { cn } from "@/lib/util";

type ConceptData = { label: string; level: MasteryLevel; mastery: number; pending: boolean; focus: boolean; unlinked: boolean };
type LinkData = { label: string; level: MasteryLevel; due: boolean; suggested: boolean; selected: boolean };

function tilt(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 7) - 3) * 0.6; // -1.8deg .. 1.8deg
}

const ConceptNode = memo(function ConceptNode({ id, data, selected }: NodeProps<Node<ConceptData>>) {
  const color = data.unlinked ? "var(--muted)" : LEVEL_COLORS[data.level];
  return (
    <div
      className={cn(
        "relative min-w-28 max-w-52 rounded-[10px] border-2 border-ink bg-surface px-4 pb-2 pt-3 text-center transition-shadow",
        selected ? "shadow-[4px_4px_0_var(--primary)]" : "shadow-[3px_3px_0_var(--ink)]",
        data.pending && "outline-4 outline-dashed outline-gold outline-offset-4",
        data.focus && "outline-4 outline-gold outline-offset-4",
      )}
      style={{ transform: `rotate(${tilt(id)}deg)` }}
    >
      {/* status tab, like a colored index-card strip */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-2 rounded-t-[8px]" style={{ background: data.level === "new" && !data.unlinked ? "var(--teal)" : color }} />
      {(["Top", "Right", "Bottom", "Left"] as const).map((p) => (
        <Handle key={p} id={p} type="source" position={Position[p]} />
      ))}
      <div className="font-display text-[17px] font-bold leading-tight">{data.label}</div>
      <div className="mt-0.5 font-hand text-[17px] leading-none text-text-2">{data.unlinked ? "not connected" : LEVEL_LABELS[data.level].toLowerCase()}</div>
    </div>
  );
});

const LinkEdge = memo(function LinkEdge(props: EdgeProps<Edge<LinkData>>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props;
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const color = data?.suggested ? "var(--muted)" : data?.level === "new" ? "var(--text-2)" : LEVEL_COLORS[data?.level ?? "new"];
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: color,
          strokeWidth: data?.selected ? 3.5 : 2.6,
          strokeLinecap: "round",
          strokeDasharray: data?.suggested ? "7 7" : data?.due ? "2 6" : undefined,
          filter: "url(#sketchy)",
        }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className={cn(
            "nodrag nopan pointer-events-auto absolute cursor-pointer rounded-md px-2 font-hand text-[19px] font-bold leading-snug",
            data?.suggested ? "border-2 border-dashed border-muted bg-bg text-text-2" : "bg-bg text-text",
            data?.selected && "marker",
          )}
          style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
        >
          {data?.suggested ? `${data.label}?` : data?.label}
          {data?.due && !data.suggested ? <span className="ml-1 text-amber">(fading)</span> : null}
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
  onSelectSuggestion: (source: string, target: string) => void;
  onMoveConcept: (id: string, x: number, y: number) => void;
  onEditConcept: (id: string) => void;
  onPaneClick?: () => void;
}

function Canvas(props: CanvasProps) {
  const { map, selectedLinkId, focusConceptId, linkMode, onConnect, onSelectLink, onSelectSuggestion, onMoveConcept, onEditConcept, onPaneClick } = props;
  const [pendingSource, setPendingSource] = useState<string | null>(null);
  const flow = useReactFlow();

  const derived = useMemo<Node<ConceptData>[]>(() => {
    const now = new Date();
    const linked = new Set(map.links.flatMap((l) => [l.source, l.target]));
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
      },
      ariaLabel: `${c.label}. ${linked.has(c.id) ? LEVEL_LABELS[conceptLevel(map, c.id, now)] : "Not connected yet"}`,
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
    const real: Edge<LinkData>[] = map.links.map((l) => ({
      id: l.id,
      source: l.source,
      target: l.target,
      type: "link",
      markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: LEVEL_COLORS[linkLevel(l, now)] === "var(--muted)" ? "#4a5878" : undefined },
      data: { label: linkVerb(l.type), level: linkLevel(l, now), due: isDue(l.card, now), suggested: false, selected: l.id === selectedLinkId },
      ariaLabel: `Link: ${linkVerb(l.type)}. ${LEVEL_LABELS[linkLevel(l, now)]}`,
    }));
    const sugg: Edge<LinkData>[] = (map.suggestions ?? []).map((s) => ({
      id: `s:${s.source}:${s.target}`,
      source: s.source,
      target: s.target,
      type: "link",
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      data: { label: linkVerb(s.type), level: "new", due: false, suggested: true, selected: false },
    }));
    return [...real, ...sugg];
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
      onEdgeClick={(_, e) => {
        if (e.id.startsWith("s:")) onSelectSuggestion(e.source, e.target);
        else onSelectLink(e.id);
      }}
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
      <Background gap={22} size={1.4} color="var(--dot)" />
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap position="bottom-right" pannable zoomable className="!hidden md:!block" nodeColor={() => "var(--teal)"} maskColor="rgba(27,42,73,0.08)" />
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
