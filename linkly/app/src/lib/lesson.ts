// Builds the AI requests for Memo's visual lessons and lines up the narration with the map.
import { notesContext } from "./ai/client";
import type { TaskIn } from "./ai/schemas";
import { studyText } from "./notebook";
import { learnerFor } from "./learner";
import { linkVerb, type ConceptMap, type LinkRecord, type Notebook, type Profile, type Walkthrough } from "./types";

export function linkStatement(map: ConceptMap, l: Pick<LinkRecord, "source" | "target" | "type">): string {
  const label = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "?";
  return `${label(l.source)} ${linkVerb(l.type)} ${label(l.target)}`;
}

/** Diagram request for a whole map, or for one link and its neighbours. */
export function diagramInput(nb: Notebook, map: ConceptMap, focusLinkId?: string): TaskIn<"diagram"> {
  const focus = focusLinkId ? map.links.find((l) => l.id === focusLinkId) : undefined;
  const near = focus ? map.links.filter((l) => [l.source, l.target].some((c) => c === focus.source || c === focus.target)) : map.links;
  const conceptIds = focus ? new Set(near.flatMap((l) => [l.source, l.target])) : null;
  const concepts = map.concepts
    .filter((c) => !conceptIds || conceptIds.has(c.id))
    .slice(0, 15)
    .map((c) => ({ label: c.label.slice(0, 200), description: c.description?.slice(0, 400) }));
  return {
    notes: notesContext(studyText(nb), concepts.map((c) => c.label), focus ? 6_000 : 12_000),
    title: map.title.slice(0, 200),
    concepts: concepts.length ? concepts : [{ label: map.title.slice(0, 200) }],
    links: near.slice(0, 24).map((l) => linkStatement(map, l)),
    focus: focus ? linkStatement(map, focus) : "",
  };
}

export function walkInput(nb: Notebook, map: ConceptMap, profile?: Profile): TaskIn<"walkthrough"> {
  return {
    ...(profile ? learnerFor(nb, profile) : {}),
    notes: notesContext(studyText(nb), map.concepts.map((c) => c.label)),
    title: map.title.slice(0, 200),
    concepts: map.concepts.slice(0, 15).map((c) => ({ label: c.label.slice(0, 200), description: c.description?.slice(0, 400) })),
    links: map.links.slice(0, 24).map((l) => ({ id: l.id, statement: linkStatement(map, l) })),
  };
}

export interface WalkStep {
  linkId: string;
  say: string;
}

/**
 * Narration in the AI's teaching order, but only for links that still exist, each once.
 * Links the AI skipped get a plain fallback line so the walkthrough always covers the map.
 */
export function walkSteps(map: ConceptMap, walk: Walkthrough | undefined): WalkStep[] {
  const ids = new Set(map.links.map((l) => l.id));
  const seen = new Set<string>();
  const steps: WalkStep[] = [];
  for (const s of walk?.steps ?? []) {
    if (!ids.has(s.id) || seen.has(s.id)) continue;
    seen.add(s.id);
    steps.push({ linkId: s.id, say: s.say });
  }
  for (const l of map.links) {
    if (seen.has(l.id)) continue;
    const src = map.concepts.find((c) => c.id === l.source);
    // The screen shows the link as the step's title, so the description alone, when there is one.
    steps.push({ linkId: l.id, say: src?.description || `${linkStatement(map, l)}.` });
  }
  return steps;
}

/** Request for a composed picture of a whole topic. */
export function sketchInput(nb: Notebook, map: ConceptMap): TaskIn<"sketch"> {
  const concepts = map.concepts.slice(0, 15).map((c) => ({ label: c.label.slice(0, 200), description: c.description?.slice(0, 400) }));
  return {
    notes: notesContext(studyText(nb), concepts.map((c) => c.label), 8_000),
    title: map.title.slice(0, 200),
    concepts: concepts.length ? concepts : [{ label: map.title.slice(0, 200) }],
    links: map.links.slice(0, 24).map((l) => linkStatement(map, l)),
  };
}
