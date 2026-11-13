// Shared colours and stroke for every drawing, so glyphs, scenes and AI sketches look like one hand.
export const C = {
  ink: "var(--art-ink)",
  sun: "#FFC93C",
  sunDeep: "#F5A300",
  sky: "#CFE9FF",
  water: "#5BB0F7",
  deep: "#2F7BD9",
  leaf: "#5CCB85",
  dleaf: "#2E9E5B",
  soil: "#B98555",
  dsoil: "#8A5E38",
  sand: "#F2D7A0",
  red: "#F0605D",
  dred: "#C63D3B",
  pink: "#FFA9BA",
  purple: "#9B7BF2",
  dpurple: "#6E4FD0",
  orange: "#FF9447",
  grey: "#C9D1DB",
  dgrey: "#8792A2",
  white: "#FFFFFF",
  cream: "#FFF3D6",
  teal: "#3CC6B8",
} as const;

export type Tint = keyof typeof C;

/** Outline shared by all drawings. Spread onto a <g>. */
export const INK = {
  fill: "none",
  stroke: C.ink,
  strokeWidth: 2.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
