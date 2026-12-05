import { BookOpen, Brain, Calculator, ChatCircle, Flask, GlobeHemisphereWest } from "@phosphor-icons/react/dist/ssr";
import type { Notebook } from "@/lib/types";
import { artFor, type Art } from "./NotebookArt";

const ICONS: Record<Art, typeof BookOpen> = {
  books: BookOpen,
  flask: Flask,
  globe: GlobeHemisphereWest,
  brain: Brain,
  calculator: Calculator,
  bubble: ChatCircle,
};

/** A notebook's subject as a plain line icon, in the colour of the text around it. */
export function NotebookIcon({ nb, className }: { nb: Pick<Notebook, "title" | "subject" | "maps">; className?: string }) {
  const Glyph = ICONS[artFor(nb)];
  return <Glyph className={className} weight="duotone" aria-hidden />;
}
