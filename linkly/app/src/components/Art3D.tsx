import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";
import { Icon3D, type Icon3DName } from "./Icon3D";
import { artFor, type Art } from "./NotebookArt";

export type Art3DName = Art | "hero" | "notes" | "cards" | "puzzle" | "chart" | "mic" | "calendar" | "diagram" | "video";

/** The pale ground each subject sits on. */
const HUE: Record<Art, number> = { globe: 0, flask: 1, calculator: 2, bubble: 3, books: 4, brain: 5 };
export const hueFor = (nb: Pick<Notebook, "title" | "subject" | "maps">) => HUE[artFor(nb)];

/** The line glyph for each object that isn't one of the six subjects. */
const OBJECT: Record<Exclude<Art3DName, Art | "hero">, Icon3DName> = {
  notes: "notes",
  cards: "cards",
  puzzle: "puzzle",
  chart: "chart",
  mic: "mic",
  calendar: "calendar",
  diagram: "diagram",
  video: "play",
};

/**
 * A subject or feature as a flat tile: a soft square in the subject's tint (plain paper for features) with one line glyph,
 * the same style as every icon in the app. Only the landing's composite `hero` scene is still a picture. Decorative: the words beside it say the same.
 */
export function Art3D({ name, className, eager = false }: { name: Art3DName; className?: string; eager?: boolean }) {
  if (name === "hero")
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small static webp, also served by the offline app build
      <img
        src="/art3d/hero.webp"
        alt=""
        width={700}
        height={560}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
        style={{ maskImage: HERO_FADE, WebkitMaskImage: HERO_FADE }}
        className={cn("pointer-events-none max-w-none select-none object-contain", className)}
      />
    );
  const subject = name in HUE;
  const glyph: Icon3DName = subject ? (name as Icon3DName) : OBJECT[name as keyof typeof OBJECT];
  return (
    <span
      aria-hidden
      className={cn("art-tile pointer-events-none inline-flex aspect-square shrink-0 select-none items-center justify-center text-text", className)}
      style={{ background: subject ? `var(--tint-${HUE[name as Art]})` : "var(--track)" }}
    >
      <Icon3D name={glyph} className="size-[44%] [&>svg]:size-full" />
    </span>
  );
}
const HERO_FADE = "linear-gradient(to left, transparent, #000 12%)";
