// Draws a topic as a diagram straight from its ideas and connections: no AI, instant, always available.
// The AI can redraw it with a richer template later; this is what the page shows in the meantime.
import { isGhost, linkVerb, type ConceptMap, type Diagram, type LinkType } from "./types";

type Item = Diagram["items"][number];
export type DiagramKind = Diagram["kind"];

const STRUCTURE = new Set<LinkType>(["is_part_of", "is_a", "example_of"]);
const FLOW = new Set<LinkType>(["causes", "leads_to", "produces", "requires"]);
const PAIR = new Set<LinkType>(["opposite_of", "similar_to"]);

export const KIND_LABEL: Record<DiagramKind, string> = {
  process: "Steps",
  cycle: "Cycle",
  cause_effect: "Cause and effect",
  hierarchy: "Parts and types",
  compare: "Comparison",
  timeline: "Timeline",
  trend: "Trends",
  balance: "Balance",
  graph: "Graph",
  formula: "Formula",
};

const BLANK = { sides: { left: "", right: "" }, relation: "", axes: { x: "", y: "" }, trends: [] as Diagram["trends"], edges: [] as Diagram["edges"], curves: [] as Diagram["curves"] };

function item(label: string, detail = ""): Item {
  return { label, detail: detail || label, icon: "", parent: "", side: "both", when: "", value: "", row: 0, col: 0 };
}

/** If the links form one unbranched path (or loop), return the concept ids in order. */
function chain(ids: string[], edges: { from: string; to: string }[]): { order: string[]; loop: boolean } | null {
  if (edges.length < 2) return null;
  const out = new Map<string, string[]>();
  const inn = new Map<string, number>();
  for (const e of edges) {
    out.set(e.from, [...(out.get(e.from) ?? []), e.to]);
    inn.set(e.to, (inn.get(e.to) ?? 0) + 1);
  }
  const used = ids.filter((id) => out.has(id) || inn.has(id));
  if (used.some((id) => (out.get(id)?.length ?? 0) > 1 || (inn.get(id) ?? 0) > 1)) return null;
  const starts = used.filter((id) => !inn.get(id));
  const loop = starts.length === 0;
  if (starts.length > 1) return null;
  const order: string[] = [];
  let cur: string | undefined = loop ? used[0] : starts[0];
  while (cur && !order.includes(cur)) {
    order.push(cur);
    cur = out.get(cur)?.[0];
  }
  if (order.length !== used.length || order.length < 3) return null;
  return { order, loop };
}

/**
 * Pick the picture that fits how the ideas are connected:
 * a tree for parts and types, numbered steps for a single path, a loop for a cycle,
 * two columns for a contrast, and labelled arrows for everything else.
 */
export function diagramFromMap(map: ConceptMap): Diagram {
  const label = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "";
  const detail = (id: string) => map.concepts.find((c) => c.id === id)?.description ?? "";
  const links = map.links.filter((l) => label(l.source) && label(l.target) && l.source !== l.target);
  const concepts = map.concepts.slice(0, 12);
  const base = { ...BLANK, title: map.title, items: concepts.map((c) => item(c.label, c.description)) };
  const count = (set: Set<LinkType>) => links.filter((l) => set.has(l.type)).length;
  const pending = links.filter(isGhost).length;
  const note = pending ? ` ${pending} of these connections are still yours to explain.` : "";

  if (!links.length) {
    return { ...base, kind: "process", caption: "The ideas in this topic, in the order they appear in your notes." };
  }

  // Parts and types: a tree, child under parent.
  if (count(STRUCTURE) >= links.length * 0.6) {
    const parent = new Map<string, string>();
    for (const l of links) if (STRUCTURE.has(l.type) && !parent.has(l.source)) parent.set(l.source, l.target);
    return {
      ...base,
      kind: "hierarchy",
      items: concepts.map((c) => ({ ...item(c.label, c.description), parent: parent.has(c.id) ? label(parent.get(c.id)!) : "" })),
      caption: `How the ideas in ${map.title} nest inside one another.${note}`,
    };
  }

  // One contrast between two ideas: two columns, each with what hangs off it.
  const pair = links.find((l) => PAIR.has(l.type));
  if (pair && count(PAIR) === 1 && concepts.length >= 4) {
    const near = (id: string) => new Set(links.filter((l) => l !== pair && (l.source === id || l.target === id)).map((l) => (l.source === id ? l.target : l.source)));
    const L = near(pair.source);
    const R = near(pair.target);
    const rest = concepts.filter((c) => c.id !== pair.source && c.id !== pair.target);
    if (rest.some((c) => L.has(c.id)) && rest.some((c) => R.has(c.id))) {
      return {
        ...base,
        kind: "compare",
        sides: { left: label(pair.source), right: label(pair.target) },
        items: rest.map((c) => ({ ...item(c.label, c.description), side: L.has(c.id) && R.has(c.id) ? "both" : L.has(c.id) ? "left" : R.has(c.id) ? "right" : "both" })),
        caption: `${label(pair.source)} ${linkVerb(pair.type)} ${label(pair.target)}. Each column lists what belongs to it.${note}`,
      };
    }
  }

  const edges = links.map((l) => ({ from: l.source, to: l.target, label: linkVerb(l.type), why: l.explanation ?? "" }));

  // A single path of causes: numbered steps, or a loop when it closes.
  if (count(FLOW) >= links.length * 0.8) {
    const c = chain(concepts.map((x) => x.id), edges);
    if (c) {
      return {
        ...base,
        kind: c.loop ? "cycle" : "process",
        items: c.order.map((id) => item(label(id), detail(id))),
        caption: c.loop ? `Each step leads to the next and the last leads back to the first.${note}` : `Each step leads to the next.${note}`,
      };
    }
  }

  return {
    ...base,
    kind: "cause_effect",
    edges: edges.map((e) => ({ from: label(e.from), to: label(e.to), label: e.label, why: e.why })).slice(0, 14),
    caption: `Follow the arrows: each one says how one idea acts on the next.${note}`,
  };
}

/** The diagram to show for a topic: the saved drawing, or one built on the spot. */
export function topicDiagram(map: ConceptMap): Diagram {
  return map.lesson?.diagram ?? diagramFromMap(map);
}
