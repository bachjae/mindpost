// A study session as a trip: start at a random station and ride real links (track) from one
// concept to the next, ending at a real station. When the next link isn't connected to where
// you are, you "transfer" to another station in the same session.
import type { QueueItem } from "./srs";
import { dayKey } from "./util";
import type { Notebook } from "./types";

export interface RouteStop {
  key: string; // mapId:conceptId
  label: string;
  /** You changed trains to get here (no track from the previous stop). */
  transfer: boolean;
}

export interface Route {
  /** Queue in riding order: link items follow the track, myths come last. */
  queue: QueueItem[];
  /** Stations passed, in order. A link item i goes from stops[j] to stops[j+1]. */
  stops: RouteStop[];
  /** For each queue item, the index in `stops` where that ride ends (myths: -1). */
  arrivals: number[];
}

/** Small deterministic random generator, so a day's route looks the same on Home and in the session. */
export function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function routeSeed(minutes: number, round = 0, now = new Date()): string {
  return `${dayKey(now)}:${minutes}:${round}`;
}

export function planRoute(items: QueueItem[], notebooks: Notebook[], rand: () => number = Math.random): Route {
  const label = (mapKey: string) => {
    const [nbId, mapId, conceptId] = mapKey.split(":");
    const map = notebooks.find((n) => n.id === nbId)?.maps.find((m) => m.id === mapId);
    return map?.concepts.find((c) => c.id === conceptId)?.label ?? "?";
  };
  type Ride = { item: Extract<QueueItem, { kind: "link" }>; a: string; b: string };
  const rides: Ride[] = [];
  const myths: QueueItem[] = [];
  for (const it of items) {
    if (it.kind !== "link") {
      myths.push(it);
      continue;
    }
    const link = notebooks.find((n) => n.id === it.notebookId)?.maps.find((m) => m.id === it.mapId)?.links.find((l) => l.id === it.linkId);
    if (!link) continue;
    rides.push({ item: it, a: `${it.notebookId}:${it.mapId}:${link.source}`, b: `${it.notebookId}:${it.mapId}:${link.target}` });
  }
  const queue: QueueItem[] = [];
  const stops: RouteStop[] = [];
  const arrivals: number[] = [];
  const left = new Set(rides.map((_, i) => i));
  const degree = (station: string) => [...left].filter((i) => rides[i].a === station || rides[i].b === station).length;

  let at: string | null = null;
  while (left.size) {
    // A ride that starts where we are, if any.
    const here = at ? [...left].filter((i) => rides[i].a === at || rides[i].b === at) : [];
    let pick: number;
    let from: string;
    if (here.length) {
      // Prefer the ride whose far end has more track left, so the trip keeps going.
      pick = here.sort((x, y) => {
        const fx = rides[x].a === at ? rides[x].b : rides[x].a;
        const fy = rides[y].a === at ? rides[y].b : rides[y].a;
        return degree(fy) - degree(fx) || x - y;
      })[0];
      from = at!;
    } else {
      // Start (or change trains) at a random end of a line, so the trip runs the whole line.
      const stations = [...new Set([...left].flatMap((i) => [rides[i].a, rides[i].b]))];
      const minDeg = Math.min(...stations.map(degree));
      const ends = stations.filter((st) => degree(st) === minDeg);
      from = ends[Math.floor(rand() * ends.length)];
      pick = [...left].find((i) => rides[i].a === from || rides[i].b === from)!;
      stops.push({ key: from, label: label(from), transfer: at !== null });
    }
    const r = rides[pick];
    const to = r.a === from ? r.b : r.a;
    left.delete(pick);
    queue.push(r.item);
    stops.push({ key: to, label: label(to), transfer: false });
    arrivals.push(stops.length - 1);
    at = to;
  }
  for (const m of myths) {
    queue.push(m);
    arrivals.push(-1);
  }
  return { queue, stops, arrivals };
}
