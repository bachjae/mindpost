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
import { isGhost, linkVerb } from "@/lib/types";
import { conceptLevel, conceptMastery, isDue, linkLevel, LEVEL_COLORS, LEVEL_LABELS, type MasteryLevel } from "@/lib/srs";
import { cn } from "@/lib/util";

type ConceptData = { label: string; level: MasteryLevel; mastery: number; pending: boolean; focus: boolean; unlinked: boolean; ghostOnly: boolean };
type LinkData = { label: string; level: MasteryLevel; due: boolean; ghost: boolean; selected: boolean };

const ConceptNode = memo(function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const color = data.unlinked ? "var(--border-strong)" : LEVEL_COLORS[data.level];
  const status = data.ghostOnly ? "to explain" : data.unlinked ? "not connected" : LEVEL_LABELS[data.level].toLowerCase();
  return (
    <div
      className={cn(
        "relative min-w-28 max-w-52 overflow-hidden rounded-2xl border-2 bg-surface py-2.5 pl-5 pr-4 text-left transition-shadow",
        selected ? "border-primary shadow-[var(--shadow-lift)]" : "border-border shadow-[var(--shadow)]",
        data.pending && "outline-4 outline-dashed outline-gold outline-offset-4",
        data.focus && "outline-4 outline-gold outline-offset-4",
      )}
    >
      {/* status stripe */}
      <span aria-hidden className="absolute inset-y-0 left-0 w-2" style={{ background: data.ghostOnly ? "var(--teal)" : color }} />
      {(["Top", "Right", "Bottom", "Left"] as const).map((p) => (
        <Handle key={p} id={p} type="source" position={Position[p]} />
      ))}
      <div className="text-[16px] font-extrabold leading-tight">{data.label}</div>
      <div className="mt-0.5 text-xs font-bold text-text-2">{status}</div>
    </div>
  );
});

const LinkEdge = memo(function LinkEdge(props: EdgeProps<Edge<LinkData>>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, markerEnd } = props;
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const color = data?.ghost ? "var(--muted)" : data?.level === "new" ? "var(--text-2)" : LEVEL_COLORS[data?.level ?? "new"];
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: color,
          strokeWidth: data?.selected ? 3.5 : 2.5,
          strokeLinecap: "round",
          strokeDasharray: data?.ghost ? "8 7" : data?.due ? "2 6" : undefined,
        }}
        interactionWidth={24}
      />
      <EdgeLabelRenderer>
        <div
          className={cn(
            "nodrag nopan pointer-events-auto absolute cursor-pointer rounded-full px-2.5 py-0.5 text-[13px] font-extrabold leading-snug shadow-[var(--shadow)]",
            data?.ghost ? "border-2 border-dashed border-border-strong bg-bg text-text-2" : "border border-border bg-surface text-text",
            data?.selected && "border-primary bg-primary-soft text-primary",
          )}
          style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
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
    return map.links.map((l) => {
      const ghost = isGhost(l);
      return {
        id: l.id,
        source: l.source,
        target: l.target,
        type: "link",
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: ghost || LEVEL_COLORS[linkLevel(l, now)] === "var(--muted)" ? "#8a93a8" : undefined },
        data: { label: linkVerb(l.type), level: linkLevel(l, now), due: isDue(l.card, now), ghost, selected: l.id === selectedLinkId },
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
      <Background gap={24} size={1.4} color="var(--border)" />
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap position="bottom-right" pannable zoomable className="!hidden md:!block" nodeColor={() => "var(--teal)"} maskColor="rgba(21,32,58,0.06)" />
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
