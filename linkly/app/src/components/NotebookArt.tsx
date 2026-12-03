// The rendered object that stands for a notebook, chosen automatically by subject:
// flask (sciences), calculator (maths & economics), globe (history & geography),
// brain (psychology & medicine), bubble (languages & literature), books (general study).
import type { Notebook } from "@/lib/types";
import { Icon3D } from "./Icon3D";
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

/** The small version of it. Decorative: the notebook's name is always written next to it. */
export function ArtImage({ art, className }: { art: Art; className?: string }) {
  return <Icon3D name={art} className={cn(className ?? "size-6", "scale-125")} />;
}
