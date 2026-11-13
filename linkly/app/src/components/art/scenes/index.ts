// Every big illustration, and the rule that decides whether one fits a topic.
import type { Scene, ScenePart } from "../kit";
import { foodChain, photosynthesis, volcano, waterCycle } from "./nature";
import { atom, cell, centralDogma, circuit, heart, neuron } from "./science";

export const SCENES: Scene[] = [waterCycle, photosynthesis, cell, heart, neuron, centralDogma, atom, circuit, foodChain, volcano];

export interface SceneEntry {
  part: ScenePart;
  /** The student's own word for this part, or the part's default name. */
  label: string;
  detail: string;
  /** Index of the diagram item this part stands for, or -1 for a part the notes don't mention. */
  item: number;
}

export interface SceneFit {
  scene: Scene;
  entries: SceneEntry[];
  /** Ids of the parts in use (for optional pieces of the drawing). */
  used: Set<string>;
}

interface Idea {
  label: string;
  detail?: string;
}

function assign(scene: Scene, ideas: Idea[]): Map<string, number> {
  const taken = new Map<string, number>();
  ideas.forEach((idea, i) => {
    const part = scene.parts.find((p) => !taken.has(p.id) && p.match.test(idea.label));
    if (part) taken.set(part.id, i);
  });
  return taken;
}

/**
 * The illustration for a topic, with its parts renamed to the student's own ideas.
 * A picture is only used when the topic clearly is that subject and at least two of its parts are in the notes.
 */
export function fitScene(title: string, ideas: Idea[], sceneId?: string): SceneFit | null {
  const text = `${title} ${ideas.map((i) => i.label).join(" ")}`;
  let best: { scene: Scene; taken: Map<string, number>; score: number } | null = null;
  for (const scene of SCENES) {
    const forced = scene.id === sceneId;
    if (!forced && !scene.topic.test(text)) continue;
    const taken = assign(scene, ideas);
    if (!forced && taken.size < 2) continue;
    const score = taken.size + (forced ? 100 : 0) + (scene.topic.test(title) ? 2 : 0);
    if (!best || score > best.score) best = { scene, taken, score };
  }
  if (!best) return null;
  const { scene, taken } = best;
  const entries = scene.parts
    .filter((p) => taken.has(p.id) || !p.optional)
    .map((part) => {
      const item = taken.get(part.id) ?? -1;
      const idea = item >= 0 ? ideas[item] : null;
      const own = idea?.detail && idea.detail.toLowerCase() !== idea.label.toLowerCase() ? idea.detail : "";
      return { part, label: idea?.label ?? part.name, detail: own || part.about, item };
    });
  return { scene, entries, used: new Set(entries.map((e) => e.part.id)) };
}
