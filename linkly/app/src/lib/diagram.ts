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

/** True when the saved AI drawing still matches the topic's ideas (older saves have no stamp and count as current). */
export function diagramCurrent(map: ConceptMap): boolean {
  const l = map.lesson;
  return !!l?.diagram && (!l.diagramFor || l.diagramFor === diagramStamp(map));
}

/** The diagram to show for a topic: the saved drawing (checked again, it may be from an older version), or one built on the spot. */
export function topicDiagram(map: ConceptMap): Diagram {
  const saved = diagramCurrent(map) && map.lesson?.diagram ? finishDiagram(map, map.lesson.diagram) : null;
  return saved ?? diagramFromMap(map);
}

const KIND_NAMES = new Set<string>([...Object.keys(KIND_LABEL), ...Object.values(KIND_LABEL).map((v) => v.toLowerCase()), "cause and effect", "cause-effect"]);

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** What a saved drawing was made from: if the ideas change, the drawing is out of date. */
export function diagramStamp(map: ConceptMap): string {
  return map.concepts.map((c) => norm(c.label)).sort().join("|");
}

/**
 * Make an AI diagram fit the topic, or reject it. Small models often name the right template but leave out
 * what it needs (a cause-and-effect diagram with no arrows) or spell labels differently in different places.
 * Labels are matched loosely, missing arrows and parents come from the topic's own connections, and a diagram
 * that still can't show its template returns null, so the drawing built from the connections is kept.
 */
export function finishDiagram(map: ConceptMap, raw: Diagram): Diagram | null {
  const seen = new Set<string>();
  const byConcept = new Map(map.concepts.map((c) => [norm(c.label), c]));
  const items = raw.items
    .map((it) => ({ ...it, label: it.label.trim().slice(0, 60) }))
    .filter((it) => it.label && !seen.has(norm(it.label)) && seen.add(norm(it.label)))
    .map((it) => {
      const c = byConcept.get(norm(it.label));
      // A detail that only repeats the name teaches nothing: use the topic's own description.
      const weak = !it.detail.trim() || norm(it.detail) === norm(it.label);
      return { ...it, detail: weak ? c?.description || it.label : it.detail.trim() };
    });
  // Arrows to an idea of the topic the model forgot to draw ("World War I"): draw it (up to 8 items).
  for (const e of raw.edges)
    for (const name of [e.from, e.to]) {
      const c = byConcept.get(norm(name)) ?? byConcept.get(norm(name).replace(/^(the|a|an) /, ""));
      if (c && items.length < 8 && !items.some((it) => norm(it.label) === norm(c.label))) items.push({ ...item(c.label, c.description ?? ""), icon: "" });
    }
  if (items.length < 2) return null;
  const labels = items.map((i) => i.label);
  // "sunlight", "Sunlight ", "The sunlight" and "Sunlight energy" all mean the item "Sunlight".
  const resolve = (name: string): string | null => {
    const n = norm(name).replace(/^(the|a|an) /, "");
    if (!n) return null;
    const exact = labels.find((l) => norm(l) === n || norm(l).replace(/^(the|a|an) /, "") === n);
    if (exact) return exact;
    const near = labels.filter((l) => n.includes(norm(l)) || norm(l).includes(n));
    return near.length === 1 ? near[0] : null;
  };
  const conceptLabel = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "";
  const mapEdges = map.links
    .map((l) => ({ from: resolve(conceptLabel(l.source)), to: resolve(conceptLabel(l.target)), label: linkVerb(l.type), why: l.explanation ?? "", type: l.type }))
    .filter((e): e is { from: string; to: string; label: string; why: string; type: LinkType } => !!e.from && !!e.to && e.from !== e.to);

  const d: Diagram = { ...raw, items, curves: raw.curves ?? [], title: raw.title.trim() || map.title };
  const pairs = new Set<string>();
  // An arrow's word should be a verb; a model sometimes writes the template's name there ("cause_effect").
  const verbFor = (from: string, to: string, label: string) => {
    // "Militarism causes World War I" as a label: keep just the verb.
    let l = label.trim();
    if (from && to && norm(l).startsWith(norm(from)) && norm(l).endsWith(norm(to))) l = l.slice(from.length, l.length - to.length).trim();
    if (l && !(KIND_NAMES.has(l.toLowerCase()) || /^(edge|arrow|link|relation|connection)s?$/i.test(l))) return l.replace(/_/g, " ");
    return mapEdges.find((e) => e.from === from && e.to === to)?.label ?? "leads to";
  };
  d.edges = raw.edges
    .map((e) => ({ ...e, from: resolve(e.from) ?? "", to: resolve(e.to) ?? "", why: e.why ?? "" }))
    .map((e) => ({ ...e, label: verbFor(e.from, e.to, e.label) }))
    .filter((e) => e.from && e.to && e.from !== e.to && !pairs.has(`${e.from}>${e.to}`) && pairs.add(`${e.from}>${e.to}`));

  switch (d.kind) {
    case "cause_effect": {
      // A sparse drawing (a small model often draws 3 of 6 causes) gets the ideas the topic connects that it
      // left out (up to 8 items), with their arrows. A fuller drawing is the model's choice and stays as drawn.
      const sparse = d.items.length < Math.min(4, map.concepts.length);
      for (const l of sparse ? map.links : []) {
        for (const id of [l.source, l.target]) {
          const name = conceptLabel(id);
          if (!name || resolve(name) || d.items.length >= 8) continue;
          const c = map.concepts.find((x) => x.id === id);
          d.items.push(item(name, c?.description ?? ""));
          labels.push(name);
        }
      }
      const all = map.links
        .map((l) => ({ from: resolve(conceptLabel(l.source)), to: resolve(conceptLabel(l.target)), label: linkVerb(l.type), why: l.explanation ?? "" }))
        .filter((e): e is { from: string; to: string; label: string; why: string } => !!e.from && !!e.to && e.from !== e.to);
      for (const e of sparse || !d.edges.length ? all : []) {
        if (pairs.has(`${e.from}>${e.to}`) || pairs.has(`${e.to}>${e.from}`) || d.edges.length >= 14) continue;
        pairs.add(`${e.from}>${e.to}`);
        d.edges.push(e);
      }
      if (!d.edges.length) return null;
      break;
    }
    case "hierarchy": {
      d.items = d.items.map((it) => ({ ...it, parent: it.parent.trim() ? (resolve(it.parent) ?? "") : "" })).map((it) => (it.parent === it.label ? { ...it, parent: "" } : it));
      if (!d.items.some((it) => it.parent)) {
        const parentOf = new Map<string, string>();
        for (const e of mapEdges) if (STRUCTURE.has(e.type) && !parentOf.has(e.from)) parentOf.set(e.from, e.to);
        d.items = d.items.map((it) => ({ ...it, parent: parentOf.get(it.label) ?? "" }));
      }
      if (!d.items.some((it) => it.parent)) return null;
      break;
    }
    case "compare":
      if (!d.sides.left.trim() || !d.sides.right.trim()) return null;
      break;
    case "balance":
      if (!d.items.some((i) => i.side === "left") || !d.items.some((i) => i.side === "right")) return null;
      break;
    case "trend":
      if (!d.trends.length) return null;
      break;
    case "graph":
      if (!d.curves.length) return null;
      break;
    case "formula":
      if (!d.relation.trim() || !d.items.some((i) => i.value.trim() && d.relation.includes(i.value.trim()))) return null;
      break;
    case "timeline":
      if (!d.items.some((i) => i.when.trim())) d.kind = "process";
      break;
  }
  return d;
}
