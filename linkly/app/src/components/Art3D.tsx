import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";
import { artFor, type Art } from "./NotebookArt";

export type Art3DName = Art | "hero" | "notes" | "cards" | "puzzle" | "chart" | "mic" | "calendar" | "diagram" | "video";

/** The pale ground each subject sits on. */
const HUE: Record<Art, number> = { globe: 0, flask: 1, calculator: 2, bubble: 3, books: 4, brain: 5 };
export const hueFor = (nb: Pick<Notebook, "title" | "subject" | "maps">) => HUE[artFor(nb)];

/** The renders end before their shadows do. The last strip on the right is faded, starting clear of the object itself (as % of the width). */
const FADE: Partial<Record<Art3DName, number>> = { diagram: 4.5, books: 8, notes: 8, chart: 9 };
const fade = (name: Art3DName) => `linear-gradient(to left, transparent, #000 ${FADE[name] ?? 12}%)`;

/** One of Stickwell's rendered objects (made by HANDOFF/art/render.cjs). Decorative: the words beside it say the same. */
export function Art3D({ name, className, eager = false }: { name: Art3DName; className?: string; eager?: boolean }) {
  const w = name === "hero" ? 700 : 560;
  // eslint-disable-next-line @next/next/no-img-element -- small static webp, also served by the offline app build
  return <img src={`/art3d/${name}.webp`} alt="" width={w} height={560} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} style={{ maskImage: fade(name), WebkitMaskImage: fade(name) }} className={cn("pointer-events-none max-w-none select-none object-contain", className)} />;
}
