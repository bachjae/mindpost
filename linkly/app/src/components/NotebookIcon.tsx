import { BookOpen, Brain, Calculator, FlaskConical, Globe, MessageCircle } from "lucide-react";
import type { Notebook } from "@/lib/types";
import { artFor, type Art } from "./NotebookArt";

const ICONS: Record<Art, typeof BookOpen> = {
  books: BookOpen,
  flask: FlaskConical,
  globe: Globe,
  brain: Brain,
  calculator: Calculator,
  bubble: MessageCircle,
};

/** A notebook's subject as a plain line icon, in the colour of the text around it. */
export function NotebookIcon({ nb, className }: { nb: Pick<Notebook, "title" | "subject" | "maps">; className?: string }) {
  const Icon = ICONS[artFor(nb)];
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}
