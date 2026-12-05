// Shared colours and stroke for every drawing, so glyphs, scenes and AI sketches look like one hand.
export const C = {
  // Muted, paper-friendly colours: the same hues as before, pulled toward the app's cream so drawings sit on the page
  // like plates in a good textbook instead of stickers on it. Fills stay light; outlines carry the shape.
  ink: "var(--art-ink)",
  sun: "#F1C766",
  sunDeep: "#D9A23B",
  sky: "#E3EEF3",
  water: "#8DBAD6",
  deep: "#3F7F9F",
  leaf: "#A9CDA0",
  dleaf: "#5E9468",
  soil: "#CDAE89",
  dsoil: "#93714F",
  sand: "#EEDDBB",
  red: "#E08A78",
  dred: "#B0503F",
  pink: "#F0C3BE",
  purple: "#B7A8DE",
  dpurple: "#7563B4",
  orange: "#E9A06C",
  grey: "#DCD6CC",
  dgrey: "#9C9488",
  white: "#FFFDF9",
  cream: "#F7EFDF",
  teal: "#8CC7BB",
} as const;

export type Tint = keyof typeof C;

/** Outline shared by all drawings. Spread onto a <g>. */
export const INK = {
  fill: "none",
  stroke: C.ink,
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
