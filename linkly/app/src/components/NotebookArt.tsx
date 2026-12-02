// Precision geometric vector emblems for notebooks, chosen automatically by subject:
// flask (sciences), calculator (maths & economics), globe (history & geography),
// brain (psychology & medicine), bubble (languages & literature), books (general study).
import type { CSSProperties, ReactNode } from "react";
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

const FALLBACK_ACCENT: Record<Art, string> = {
  books: "var(--accent)",
  flask: "#10b981",
  globe: "#0ea5e9",
  brain: "#f43f5e",
  calculator: "#f59e0b",
  bubble: "#8b5cf6",
};

export function artFor(nb: Pick<Notebook, "title" | "subject" | "maps">): Art {
  const text = `${nb.subject ?? ""} ${nb.title} ${nb.maps.map((m) => m.title).join(" ")}`.toLowerCase();
  return RULES.find(([, re]) => re.test(text))?.[0] ?? "books";
}

function renderGlyph(art: Art): ReactNode {
  switch (art) {
    case "books":
      return (
        <>
          {/* Layered isometric study volumes */}
          <path d="M4.5 6.25A2.25 2.25 0 0 1 6.75 4h11A1.75 1.75 0 0 1 19.5 5.75v11.5A1.75 1.75 0 0 1 17.75 19H6.75A2.25 2.25 0 0 1 4.5 16.75V6.25Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M4.5 16.75A2.25 2.25 0 0 1 6.75 14.5H19.5v2.75A1.75 1.75 0 0 1 17.75 19H6.75a2.25 2.25 0 0 1-2.25-2.25Z" fill="currentColor" fillOpacity="0.26" />
          <path d="M12.5 4v6.25l2-1.35 2 1.35V4" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 6.25A2.25 2.25 0 0 1 6.75 4h11A1.75 1.75 0 0 1 19.5 5.75v12.5a1.75 1.75 0 0 1-1.75 1.75H6.75A2.25 2.25 0 0 1 4.5 17.75V6.25Z" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4.5 17.25A2.25 2.25 0 0 1 6.75 15H19.5" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
          <path d="M8 7.75h2.25" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.35" strokeLinecap="round" />
        </>
      );
    case "flask":
      return (
        <>
          {/* Precision Erlenmeyer vessel with luminous meniscus */}
          <path d="M9.75 3.75h4.5M10.5 3.75v4.4L5.2 16.7A2.35 2.35 0 0 0 7.2 20.25h9.6a2.35 2.35 0 0 0 2-3.55L13.5 8.15v-4.4" fill="currentColor" fillOpacity="0.1" />
          <path d="M7.15 13.55c1.8-.65 3.2.75 4.85.75s3.05-1.15 4.85-.6l1.95 3a2.35 2.35 0 0 1-2 3.55H7.2a2.35 2.35 0 0 1-2-3.55l1.95-3.15Z" fill="currentColor" fillOpacity="0.28" />
          <path d="M9.25 3.75h5.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M10.5 3.75v4.4L5.2 16.7A2.35 2.35 0 0 0 7.2 20.25h9.6a2.35 2.35 0 0 0 2-3.55L13.5 8.15v-4.4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.1 13.75c1.65-.55 3.15.65 4.9.65s3.2-.95 4.9-.45" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.35" strokeLinecap="round" />
          <circle cx="10.25" cy="16.85" r="0.95" fill="currentColor" />
          <circle cx="13.75" cy="17.35" r="0.7" fill="currentColor" fillOpacity="0.75" />
        </>
      );
    case "globe":
      return (
        <>
          {/* Orbital meridian sphere */}
          <circle cx="12" cy="12" r="8.25" fill="currentColor" fillOpacity="0.14" />
          <ellipse cx="12" cy="12" rx="3.85" ry="8.25" fill="currentColor" fillOpacity="0.18" />
          <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.65" />
          <ellipse cx="12" cy="12" rx="3.85" ry="8.25" stroke="currentColor" strokeWidth="1.45" />
          <path d="M4.2 9.25h15.6M4.2 14.75h15.6" stroke="currentColor" strokeOpacity="0.65" strokeWidth="1.35" strokeLinecap="round" />
          <path d="M6.8 6.4A7.2 7.2 0 0 1 12 4.9" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
        </>
      );
    case "brain":
      return (
        <>
          {/* Dual-hemisphere neural emblem */}
          <path d="M12 5.5a3.25 3.25 0 0 0-5.7 2.1A3.4 3.4 0 0 0 4.5 11a3.5 3.5 0 0 0 1.65 2.97A3.25 3.25 0 0 0 9.25 19H12V5.5Z" fill="currentColor" fillOpacity="0.22" />
          <path d="M12 5.5a3.25 3.25 0 0 1 5.7 2.1A3.4 3.4 0 0 1 19.5 11a3.5 3.5 0 0 1-1.65 2.97A3.25 3.25 0 0 1 14.75 19H12V5.5Z" fill="currentColor" fillOpacity="0.12" />
          <path d="M12 5.5a3.25 3.25 0 0 0-5.7 2.1A3.4 3.4 0 0 0 4.5 11a3.5 3.5 0 0 0 1.65 2.97A3.25 3.25 0 0 0 9.25 19H12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 5.5a3.25 3.25 0 0 1 5.7 2.1A3.4 3.4 0 0 1 19.5 11a3.5 3.5 0 0 1-1.65 2.97A3.25 3.25 0 0 1 14.75 19H12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 5v14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8.5 10.25c1.1 0 1.9.7 2.1 1.75M15.5 10.25c-1.1 0-1.9.7-2.1 1.75" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.3" strokeLinecap="round" />
        </>
      );
    case "calculator":
      return (
        <>
          {/* Tactile matrix keypad & display */}
          <rect x="5" y="3.5" width="14" height="17" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.65" />
          <rect x="7.5" y="6" width="9" height="3.75" rx="1.15" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.35" />
          <circle cx="8.5" cy="13" r="0.95" fill="currentColor" />
          <circle cx="12" cy="13" r="0.95" fill="currentColor" />
          <circle cx="15.5" cy="13" r="0.95" fill="currentColor" />
          <circle cx="8.5" cy="16.5" r="0.95" fill="currentColor" />
          <circle cx="12" cy="16.5" r="0.95" fill="currentColor" />
          <path d="M14.65 16.5h1.7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case "bubble":
      return (
        <>
          {/* Layered Socratic dialogue prism */}
          <path d="M5.75 5.25h10.5A2.75 2.75 0 0 1 19 8v5.5a2.75 2.75 0 0 1-2.75 2.75H10.6L6.75 19.2v-2.95H5.75A2.75 2.75 0 0 1 3 13.5V8a2.75 2.75 0 0 1 2.75-2.75Z" fill="currentColor" fillOpacity="0.18" />
          <path d="M19 9.5h.75A2.25 2.25 0 0 1 22 11.75v4.5a2.25 2.25 0 0 1-2.25 2.25H19l-2.5 2v-2h-3.25" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5.75 5.25h10.5A2.75 2.75 0 0 1 19 8v5.5a2.75 2.75 0 0 1-2.75 2.75H10.6L6.75 19.2v-2.95H5.75A2.75 2.75 0 0 1 3 13.5V8a2.75 2.75 0 0 1 2.75-2.75Z" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.25 9.5h7.5M7.25 12.25h4.75" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.45" strokeLinecap="round" />
        </>
      );
  }
}

/** Precision vector emblem. Decorative: the notebook's name is always written next to it. */
export function ArtImage({ art, className }: { art: Art; className?: string }) {
  const hasExplicitSize = /\b(size-|w-|h-)/.test(className ?? "");
  const hasExplicitColor = /\btext-/.test(className ?? "");
  const style: CSSProperties | undefined = hasExplicitColor
    ? undefined
    : { color: `var(--hue-accent, ${FALLBACK_ACCENT[art]})` };

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={style}
      className={cn("pointer-events-none shrink-0 select-none", !hasExplicitSize && "size-6", className)}
    >
      {renderGlyph(art)}
    </svg>
  );
}
