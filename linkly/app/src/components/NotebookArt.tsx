// A soft 3D object for a notebook, chosen from its subject: a flask for the sciences, a calculator for maths,
// a globe for history and geography, a brain for psychology, a speech bubble for languages, books otherwise.
import type { Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export type Art = "books" | "flask" | "globe" | "brain" | "calculator" | "bubble";

const RULES: [Art, RegExp][] = [
  ["brain", /psych|neuro|brain|mind|behaviou?r|medic|health|nurs|anatom/],
  ["flask", /biolog|chem|physic|science|cell|photosynth|molecul|atom|enzyme|ecolog|genetic|organism|plant|respiration/],
  ["calculator", /math|calcul|algebra|geometr|statist|probab|econom|financ|account|trig|equation|number/],
  ["globe", /geograph|histor|politic|world|war\b|empire|civili|climate|earth|countr|govern|law\b|water cycle/],
  ["bubble", /languag|english|spanish|french|german|chinese|japanese|literat|poem|poetry|novel|grammar|vocab|writing|essay|debate/],
];

export function artFor(nb: Pick<Notebook, "title" | "subject" | "maps">): Art {
  const text = `${nb.subject ?? ""} ${nb.title} ${nb.maps.map((m) => m.title).join(" ")}`.toLowerCase();
  return RULES.find(([, re]) => re.test(text))?.[0] ?? "books";
}

/** The object as an image. Decorative: the notebook's name is always written next to it. */
export function ArtImage({ art, className }: { art: Art; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- small static PNGs, no optimisation needed
  return <img src={`/art/${art}.png`} alt="" aria-hidden draggable={false} className={cn("pointer-events-none select-none object-contain", className)} />;
}
