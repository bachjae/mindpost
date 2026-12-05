// Small hand-drawn pictures (64×64) used inside diagrams, on notebook covers and in AI sketches.
// Every glyph is plain SVG in one style: soft fills, dark rounded outline.
import type { ReactNode } from "react";
import { C, INK } from "./palette";

const N = { stroke: "none" } as const; // fill only, no outline

/** A ball with text in it: chemical formulas and symbols ("O₂", "ATP", "Na⁺"). */
export function ChemBall({ text, fill = C.sky }: { text: string; fill?: string }) {
  const size = text.length <= 2 ? 22 : text.length === 3 ? 17 : text.length === 4 ? 14 : 11;
  return (
    <>
      <circle cx="32" cy="32" r="24" fill={fill} />
      <path d="M17 24a17 17 0 0 1 11-9" stroke={C.white} strokeWidth="2.25" />
      <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="900" fill={C.ink} stroke="none" style={{ fontFamily: "inherit" }}>
        {text}
      </text>
    </>
  );
}

/** A soft blob with the idea's first letter: used when no picture fits. */
export function Monogram({ text, fill = C.sky }: { text: string; fill?: string }) {
  const letter = (text.trim().match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();
  return (
    <>
      <path d="M32 7c12 0 24 7 25 22s-9 28-25 28S6 46 7 30 20 7 32 7z" fill={fill} />
      <path d="M17 22a17 17 0 0 1 10-8" stroke={C.white} strokeWidth="2.25" />
      <text x="32" y="34" textAnchor="middle" dominantBaseline="central" fontSize="26" fontWeight="900" fill={C.ink} stroke="none" style={{ fontFamily: "inherit" }}>
        {letter}
      </text>
    </>
  );
}

const cloudPath = "M17 46h31a10 10 0 0 0 2-19.800A14 14 0 0 0 23 22a12 12 0 0 0-6 24z";

export const GLYPHS: Record<string, () => ReactNode> = {
  // ---------- sky, water, earth ----------
  sun: () => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d="M32 6v7" stroke={C.sunDeep} strokeWidth="2.5" transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="14" fill={C.sun} />
      <path d="M24 28a9 9 0 0 1 6-5" stroke={C.white} strokeWidth="1.75" />
    </>
  ),
  cloud: () => (
    <>
      <path d={cloudPath} fill={C.white} />
      <path d="M22 40h20" stroke={C.grey} />
    </>
  ),
  rain: () => (
    <>
      <path d={cloudPath} fill={C.white} transform="translate(0 -12)" />
      <path d="M22 42l-3 8M33 42l-3 8M44 42l-3 8M27 52l-2 6M38 52l-2 6" stroke={C.deep} strokeWidth="2.25" />
    </>
  ),
  snow: () => (
    <>
      <path d={cloudPath} fill={C.white} transform="translate(0 -12)" />
      {[
        [21, 46],
        [33, 52],
        [44, 45],
      ].map(([x, y]) => (
        <path key={x} d={`M${x - 4} ${y}h8M${x} ${y - 4}v8M${x - 3} ${y - 3}l6 6M${x + 3} ${y - 3}l-6 6`} stroke={C.water} strokeWidth="2" />
      ))}
    </>
  ),
  drop: () => (
    <>
      <path d="M32 7C25 20 15 29 15 40a17 17 0 0 0 34 0C49 29 39 20 32 7z" fill={C.water} />
      <path d="M22 40a10 10 0 0 0 7 9" stroke={C.white} strokeWidth="2.25" />
    </>
  ),
  vapor: () => (
    <>
      <path d="M8 52c5-4 9-4 14 0s9 4 14 0 9-4 14 0 6 3 8 2v6H8z" fill={C.water} />
      <path d="M20 42c-5-6 5-9 0-15s5-9 0-15M32 44c-5-6 5-9 0-15s5-9 0-15M44 42c-5-6 5-9 0-15s5-9 0-15" stroke={C.deep} />
    </>
  ),
  condense: () => (
    <>
      <path d={cloudPath} fill={C.white} transform="translate(0 -8)" />
      <circle cx="22" cy="50" r="3.500" fill={C.water} />
      <circle cx="33" cy="54" r="4.500" fill={C.water} />
      <circle cx="44" cy="49" r="3" fill={C.water} />
      <path d="M33 25v10M29 31l4 4 4-4" stroke={C.deep} />
    </>
  ),
  ocean: () => (
    <>
      <path d="M6 30c5-5 9-5 13 0s9 5 13 0 9-5 13 0 8 5 13 0v26H6z" fill={C.water} />
      <path d="M6 43c5-4 9-4 13 0s9 4 13 0 9-4 13 0 8 4 13 0" stroke={C.deep} />
      <path d="M14 20c2-3 5-3 7 0M40 16c2-3 5-3 7 0" stroke={C.dgrey} strokeWidth="2" />
    </>
  ),
  river: () => (
    <>
      <path d="M6 12h52v44H6z" fill={C.leaf} />
      <path d="M38 12c6 10-20 14-12 24s14 10 6 20H16c8-8-6-10-8-20S26 22 26 12z" fill={C.water} />
      <path d="M28 22c-2 3-5 5-8 7M24 42c3 2 5 5 5 8" stroke={C.white} strokeWidth="2" />
    </>
  ),
  mountain: () => (
    <>
      <path d="M4 54l18-34 10 16 7-10 21 28z" fill={C.grey} />
      <path d="M22 20l-7 13 5-2 3 4 4-5 4 3-9-13zM39 26l-5 8 4-1 3 3 4-3-6-7z" fill={C.white} />
    </>
  ),
  wind: () => (
    <path d="M6 24h30a7 7 0 1 0-7-8M6 36h44a7 7 0 1 1-7 8M6 48h20a6 6 0 1 1-6 7" stroke={C.deep} strokeWidth="2.25" />
  ),
  soil: () => (
    <>
      <path d="M6 14h52v42H6z" fill={C.soil} />
      <path d="M6 14h52v9H6z" fill={C.leaf} />
      <path d="M6 42c8-4 12 4 20 0s12 4 20 0 8 2 12 0v14H6z" fill={C.water} />
      <circle cx="18" cy="32" r="2.500" fill={C.dsoil} {...N} />
      <circle cx="34" cy="30" r="3" fill={C.dsoil} {...N} />
      <circle cx="47" cy="34" r="2.500" fill={C.dsoil} {...N} />
      <path d="M26 24v9M40 24v8" stroke={C.deep} strokeDasharray="2 4" />
    </>
  ),
  runoff: () => (
    <>
      <path d="M6 22l30 16 22 4v14H6z" fill={C.leaf} />
      <path d="M12 23c8 6 18 10 26 15s14 6 20 6v8c-8 0-16-2-24-7S20 34 8 28z" fill={C.water} />
      <path d="M40 12l-2 6M48 10l-2 6M32 8l-2 6" stroke={C.deep} strokeWidth="2.25" />
    </>
  ),
  tree: () => (
    <>
      <path d="M28 58V40h8v18z" fill={C.soil} />
      <path d="M32 6c9 0 15 6 15 13 6 2 9 7 9 12 0 8-7 13-15 13H23C15 44 8 39 8 31c0-5 3-10 9-12 0-7 6-13 15-13z" fill={C.leaf} />
      <path d="M32 44V30m0 6l6-6m-6 1l-5-5" stroke={C.dsoil} />
    </>
  ),
  leaf: () => (
    <>
      <path d="M10 54C8 30 22 10 54 10c0 30-18 46-44 44z" fill={C.leaf} />
      <path d="M10 54c10-14 22-26 36-36M24 40V28M33 31V20M22 42h12M31 33h12" stroke={C.dleaf} />
    </>
  ),
  plant: () => (
    <>
      <path d="M20 44h24l-3 14H23z" fill={C.orange} />
      <path d="M32 44V22" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M32 30C22 30 16 24 16 14c10 0 16 6 16 16zM32 24c0-9 6-15 16-15 0 10-6 15-16 15z" fill={C.leaf} />
    </>
  ),
  roots: () => (
    <>
      <path d="M6 28h52v28H6z" fill={C.soil} />
      <path d="M32 28V12" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M32 18c-8 0-12-4-12-10 8 0 12 4 12 10zM32 14c0-6 4-9 11-9 0 6-4 9-11 9z" fill={C.leaf} />
      <path d="M32 28v24M32 34c-6 2-10 6-12 12M32 34c6 2 10 6 12 12M32 44c-3 2-5 5-6 8M32 44c3 2 5 5 6 8" stroke={C.cream} />
    </>
  ),
  flower: () => (
    <>
      <path d="M32 36v22M32 50c-6 0-10-3-12-8M32 46c5 0 9-2 11-6" stroke={C.dleaf} strokeWidth="2.25" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="32" cy="12" rx="6.500" ry="9" fill={C.pink} transform={`rotate(${a} 32 24)`} />
      ))}
      <circle cx="32" cy="24" r="6" fill={C.sun} />
    </>
  ),
  seed: () => (
    <>
      <path d="M6 42h52v14H6z" fill={C.soil} />
      <ellipse cx="32" cy="46" rx="7" ry="5" fill={C.sand} />
      <path d="M32 42V26" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M32 30c-7 0-11-4-11-10 7 0 11 4 11 10zM32 26c0-6 4-9 10-9 0 6-4 9-10 9z" fill={C.leaf} />
    </>
  ),
  wheat: () => (
    <>
      <path d="M32 58V20" stroke={C.sunDeep} strokeWidth="2.25" />
      {[16, 26, 36].map((y) => (
        <g key={y}>
          <ellipse cx="25" cy={y} rx="4" ry="7" fill={C.sun} transform={`rotate(-30 25 ${y})`} />
          <ellipse cx="39" cy={y} rx="4" ry="7" fill={C.sun} transform={`rotate(30 39 ${y})`} />
        </g>
      ))}
      <ellipse cx="32" cy="10" rx="4" ry="7" fill={C.sun} />
    </>
  ),
  fire: () => (
    <>
      <path d="M32 6c2 10 14 14 14 30a14 14 0 0 1-28 0c0-7 4-10 6-16 3 3 4 5 4 8 2-6 4-12 4-22z" fill={C.orange} />
      <path d="M32 32c1 5 6 6 6 13a6 6 0 0 1-12 0c0-5 4-7 6-13z" fill={C.sun} />
    </>
  ),
  volcano: () => (
    <>
      <path d="M4 56l20-30h16l20 30z" fill={C.dsoil} />
      <path d="M24 26h16l4 6c-4 3-6-1-9 2s-5 0-7 3-6-1-8-5z" fill={C.red} />
      <path d="M26 18c-3-4 1-6-1-10M34 16c-2-4 2-6 0-10M41 19c-2-3 2-5 1-8" stroke={C.dgrey} strokeWidth="2.25" />
    </>
  ),
  rock: () => (
    <>
      <path d="M8 46l8-22 18-8 18 10 6 20-12 10H18z" fill={C.grey} />
      <path d="M16 24l12 10 6-18M28 34l-4 22M28 34l24-8M46 56l-6-14 18 4" stroke={C.dgrey} strokeWidth="2" />
    </>
  ),
  earth: () => (
    <>
      <circle cx="32" cy="32" r="24" fill={C.water} />
      <path d="M14 20c6-2 10 0 12 4s-2 8-6 8-4 6-8 6c-3-4-3-13 2-18zM36 10c6 2 12 6 16 12-4 2-8 0-10 4s4 6 2 10-8 2-10-4 0-8-4-10 2-10 6-12zM30 44c4-2 8 0 8 4s-2 6-4 7c-3-1-6-6-4-11z" fill={C.leaf} />
    </>
  ),
  moon: () => (
    <>
      <path d="M40 8a24 24 0 1 0 16 34A20 20 0 0 1 40 8z" fill={C.cream} />
      <circle cx="26" cy="34" r="3" fill={C.sand} {...N} />
      <circle cx="36" cy="46" r="2" fill={C.sand} {...N} />
    </>
  ),
  star: () => <path d="M32 6l7.600 16.400L57 24.600 44 37l3.600 18L32 46l-15.600 9L20 37 7 24.600l17.400-2.200z" fill={C.sun} />,
  planet: () => (
    <>
      <circle cx="32" cy="32" r="16" fill={C.orange} />
      <path d="M18 26c8 4 20 4 28 0M17 36c8 4 22 4 30 0" stroke={C.sunDeep} strokeWidth="2" />
      <path d="M14 40C6 44 3 48 5 50c3 4 20-2 34-11s22-19 19-23c-1-2-6-1-12 1" />
    </>
  ),
  rocket: () => (
    <>
      <path d="M32 4c10 8 12 22 10 36H22C20 26 22 12 32 4z" fill={C.white} />
      <path d="M22 32l-8 12h10zM42 32l8 12H40z" fill={C.red} />
      <circle cx="32" cy="22" r="5" fill={C.water} />
      <path d="M27 40h10l-2 8c-1 4-2 8-3 10-1-2-2-6-3-10z" fill={C.orange} />
    </>
  ),

  // ---------- life ----------
  cell: () => (
    <>
      <path d="M32 6c14 0 26 9 26 24S48 58 32 58 6 46 6 31 18 6 32 6z" fill={C.pink} />
      <circle cx="34" cy="32" r="10" fill={C.purple} />
      <circle cx="36" cy="30" r="3.500" fill={C.dpurple} {...N} />
      <ellipse cx="17" cy="26" rx="4" ry="2.500" fill={C.orange} transform="rotate(-30 17 26)" />
      <ellipse cx="22" cy="46" rx="4" ry="2.500" fill={C.orange} transform="rotate(30 22 46)" />
      <circle cx="46" cy="46" r="2" fill={C.dred} {...N} />
      <circle cx="48" cy="20" r="2" fill={C.dred} {...N} />
    </>
  ),
  plantcell: () => (
    <>
      <rect x="6" y="8" width="52" height="48" rx="8" fill={C.dleaf} />
      <rect x="11" y="13" width="42" height="38" rx="5" fill="#D7E8CF" />
      <rect x="26" y="22" width="22" height="22" rx="6" fill={C.sky} />
      <circle cx="19" cy="24" r="5" fill={C.purple} />
      <ellipse cx="19" cy="41" rx="5" ry="3" fill={C.leaf} />
      <ellipse cx="33" cy="47" rx="5" ry="2.500" fill={C.leaf} />
    </>
  ),
  nucleus: () => (
    <>
      <circle cx="32" cy="32" r="24" fill={C.purple} />
      <circle cx="38" cy="28" r="8" fill={C.dpurple} />
      <path d="M16 34c4-2 6 4 10 2s2 8 8 8 6 6 12 2" stroke={C.cream} strokeWidth="2" />
      <path d="M8 32h-3M59 32h-3M32 8V5M32 59v-3" strokeDasharray="1 4" />
    </>
  ),
  membrane: () => (
    <>
      {[10, 21, 32, 43, 54].map((x) => (
        <g key={x}>
          <path d={`M${x} 20v10M${x} 44V34`} stroke={C.sunDeep} strokeWidth="2" />
          <circle cx={x} cy="16" r="5" fill={C.sun} />
          <circle cx={x} cy="48" r="5" fill={C.sun} />
        </g>
      ))}
      <rect x="26" y="10" width="12" height="44" rx="6" fill={C.teal} />
    </>
  ),
  mito: () => (
    <>
      <rect x="5" y="16" width="54" height="32" rx="16" fill={C.orange} />
      <path d="M14 32c0-12 5-12 5 0s5 12 5 0 5-12 5 0 5 12 5 0 5-12 5 0 5 12 5 0 4-9 6-3" stroke={C.dred} />
    </>
  ),
  chloroplast: () => (
    <>
      <ellipse cx="32" cy="32" rx="27" ry="18" fill={C.leaf} />
      {[16, 30, 44].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="23" width="10" height="5" rx="2.500" fill={C.dleaf} />
          <rect x={x - 5} y="29.500" width="10" height="5" rx="2.500" fill={C.dleaf} />
          <rect x={x - 5} y="36" width="10" height="5" rx="2.500" fill={C.dleaf} />
        </g>
      ))}
    </>
  ),
  ribosome: () => (
    <>
      <path d="M6 30c8-6 12 6 20 0s12 6 20 0 8 2 12 0" stroke={C.red} strokeWidth="2.25" />
      <ellipse cx="32" cy="38" rx="16" ry="10" fill={C.sand} />
      <ellipse cx="32" cy="22" rx="12" ry="9" fill={C.soil} />
    </>
  ),
  dna: () => (
    <>
      <path d="M20 6c0 13 24 13 24 26S20 45 20 58M44 6c0 13-24 13-24 26s24 13 24 26" stroke={C.deep} strokeWidth="3.500" />
      <path d="M24 13h16M23 26h18M23 38h18M24 51h16" stroke={C.red} strokeWidth="2.25" />
    </>
  ),
  rna: () => (
    <>
      <path d="M8 40c8-14 12 8 20-6s12 8 20-6 6 2 10-2" stroke={C.red} strokeWidth="3.500" />
      <path d="M14 34v10M22 36v10M30 30v10M38 32v10M46 26v10M54 28v9" stroke={C.orange} strokeWidth="2.25" />
    </>
  ),
  protein: () => (
    <>
      <path d="M12 14c12-4 16 10 6 14s0 16 12 12 4-18 14-16 8 18-2 24" stroke={C.dgrey} strokeWidth="2.25" />
      {[
        [12, 14, C.red],
        [26, 16, C.sun],
        [18, 28, C.leaf],
        [22, 42, C.water],
        [34, 38, C.purple],
        [40, 24, C.orange],
        [52, 30, C.pink],
        [44, 48, C.teal],
      ].map(([x, y, f]) => (
        <circle key={`${x}${y}`} cx={x as number} cy={y as number} r="5.500" fill={f as string} />
      ))}
    </>
  ),
  enzyme: () => (
    <>
      <path d="M32 8a24 24 0 1 0 24 24H40l-8-10 8-10c-2-2-5-4-8-4z" fill={C.purple} transform="rotate(-20 32 32)" />
      <path d="M44 14l12 2-2 14-12-2z" fill={C.sun} />
    </>
  ),
  heart: () => (
    <>
      <path d="M32 56C14 44 6 34 6 23a13 13 0 0 1 26-3 13 13 0 0 1 26 3c0 11-8 21-26 33z" fill={C.red} />
      <path d="M14 22a7 7 0 0 1 7-6" stroke={C.white} strokeWidth="2.25" />
    </>
  ),
  organ_heart: () => (
    <>
      <path d="M26 8v10M36 6v12M44 12l-4 8" stroke={C.dred} strokeWidth="3.5" />
      <path d="M32 58C16 52 8 40 12 28c2-7 10-10 18-8 8-4 18-2 20 8 3 14-6 24-18 30z" fill={C.red} />
      <path d="M30 22c2 12 0 24-2 34" stroke={C.dred} />
      <path d="M18 30c2-3 5-4 8-3" stroke={C.white} strokeWidth="2.500" />
    </>
  ),
  lungs: () => (
    <>
      <path d="M32 6v20M32 26l-8 6M32 26l8 6" stroke={C.dgrey} strokeWidth="3" />
      <path d="M24 22C12 24 6 38 6 50c0 6 6 8 12 6s8-6 8-12V26c0-2-1-4-2-4zM40 22c12 2 18 16 18 28 0 6-6 8-12 6s-8-6-8-12V26c0-2 1-4 2-4z" fill={C.pink} />
    </>
  ),
  brain: () => (
    <>
      <path d="M30 10c-8-4-18 0-18 9-6 3-8 12-2 17-2 8 6 14 14 12 2 4 10 6 14 0 8 2 16-4 14-12 6-5 4-14-2-17 0-9-10-13-18-9z" fill={C.pink} />
      <path d="M32 12v36M22 20c4 0 6 3 6 6M18 34c4-2 8 0 10 3M42 20c-4 0-6 3-6 6M46 34c-4-2-8 0-10 3" stroke={C.dred} strokeWidth="2" />
    </>
  ),
  neuron: () => (
    <>
      <path d="M22 26L10 14M22 26L8 26M22 28L12 40M24 24l-2-14M26 30l30 22M56 52l4-6M56 52l-2 8M56 52l6 2" stroke={C.dpurple} strokeWidth="2.25" />
      <circle cx="24" cy="26" r="10" fill={C.purple} />
      <circle cx="24" cy="26" r="4" fill={C.dpurple} {...N} />
      <path d="M36 37l6 5M44 43l6 5" stroke={C.sun} strokeWidth="7" />
    </>
  ),
  blood: () => (
    <>
      <ellipse cx="24" cy="24" rx="16" ry="13" fill={C.red} />
      <ellipse cx="24" cy="24" rx="7" ry="5" fill={C.dred} {...N} />
      <ellipse cx="42" cy="44" rx="15" ry="12" fill={C.red} />
      <ellipse cx="42" cy="44" rx="6.500" ry="4.500" fill={C.dred} {...N} />
    </>
  ),
  bacteria: () => (
    <>
      <path d="M48 44c4 2 6 6 10 6M50 38c4 0 6 2 9 1M44 48c2 4 2 7 5 10" stroke={C.dleaf} />
      <rect x="6" y="18" width="46" height="24" rx="12" fill={C.leaf} transform="rotate(20 29 30)" />
      <path d="M18 24c4 2 4 6 8 6s4 4 8 5" stroke={C.dleaf} strokeWidth="2" />
    </>
  ),
  virus: () => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <g key={a} transform={`rotate(${a} 32 32)`}>
          <path d="M32 16V8" />
          <circle cx="32" cy="7" r="3" fill={C.red} />
        </g>
      ))}
      <circle cx="32" cy="32" r="16" fill={C.purple} />
      <circle cx="27" cy="28" r="3" fill={C.dpurple} {...N} />
      <circle cx="38" cy="36" r="4" fill={C.dpurple} {...N} />
    </>
  ),
  muscle: () => (
    <>
      <path d="M10 50c0-10 4-16 12-18l-2-14c0-6 12-8 14-2l2 12c10-8 22-2 20 10-1 8-8 12-18 12z" fill={C.sand} />
      <path d="M36 28c-4 4-10 6-14 4M30 44c6-6 16-6 20 0" stroke={C.dsoil} strokeWidth="2" />
    </>
  ),
  bone: () => (
    <path d="M18 8a7 7 0 0 1 7 9l22 22a7 7 0 1 1 3 10 7 7 0 1 1-10-3L18 24a7 7 0 1 1-3-10 7 7 0 0 1 3-6z" fill={C.cream} />
  ),
  eye: () => (
    <>
      <path d="M4 32c8-12 18-18 28-18s20 6 28 18c-8 12-18 18-28 18S12 44 4 32z" fill={C.white} />
      <circle cx="32" cy="32" r="11" fill={C.water} />
      <circle cx="32" cy="32" r="5" fill={C.ink} {...N} />
      <circle cx="35" cy="29" r="2" fill={C.white} {...N} />
    </>
  ),
  stomach: () => (
    <>
      <path d="M26 6v10c0 6-12 8-14 20s6 22 20 20 20-12 20-22-8-12-14-10V6" fill={C.pink} />
      <path d="M22 34c4 2 8 2 12 0M24 44c4 2 10 2 14 0" stroke={C.dred} strokeWidth="2" />
    </>
  ),
  tooth: () => <path d="M18 8c6-3 8 2 14 2s8-5 14-2c8 4 6 16 4 24s-2 24-8 24-4-16-10-16-4 16-10 16-6-16-8-24-4-20 4-24z" fill={C.white} />,
  person: () => (
    <>
      <circle cx="32" cy="18" r="11" fill={C.sand} />
      <path d="M10 58c0-14 10-22 22-22s22 8 22 22z" fill={C.water} />
    </>
  ),
  people: () => (
    <>
      <circle cx="18" cy="24" r="7" fill={C.sand} />
      <path d="M4 52c0-10 6-15 14-15s14 5 14 15z" fill={C.leaf} />
      <circle cx="46" cy="24" r="7" fill={C.sand} />
      <path d="M32 52c0-10 6-15 14-15s14 5 14 15z" fill={C.orange} />
      <circle cx="32" cy="22" r="9" fill={C.sand} />
      <path d="M14 58c0-12 8-18 18-18s18 6 18 18z" fill={C.water} />
    </>
  ),
  baby: () => (
    <>
      <circle cx="32" cy="34" r="20" fill={C.sand} />
      <path d="M32 14c-2-6 4-8 6-4" />
      <circle cx="25" cy="32" r="2" fill={C.ink} {...N} />
      <circle cx="39" cy="32" r="2" fill={C.ink} {...N} />
      <path d="M26 42c4 3 8 3 12 0" />
    </>
  ),
  fish: () => (
    <>
      <path d="M6 32c8-14 26-16 38-4l14-10v28L44 36C32 48 14 46 6 32z" fill={C.orange} />
      <circle cx="18" cy="29" r="2.500" fill={C.ink} {...N} />
      <path d="M30 24c3 5 3 11 0 16" stroke={C.dred} strokeWidth="2" />
    </>
  ),
  bird: () => (
    <>
      <path d="M8 34c0-12 10-18 20-16l12-10v14c8 2 12 10 10 18s-10 12-20 12S8 46 8 34z" fill={C.water} />
      <path d="M8 32l-6 4 8 2z" fill={C.sun} />
      <circle cx="18" cy="30" r="2.500" fill={C.ink} {...N} />
      <path d="M26 40c6-2 14-2 20 2" stroke={C.deep} strokeWidth="2" />
    </>
  ),
  rabbit: () => (
    <>
      <path d="M22 26c-6-10-4-20 0-20s6 10 4 20M38 26c6-10 4-20 0-20s-6 10-4 20" fill={C.cream} />
      <ellipse cx="30" cy="42" rx="18" ry="16" fill={C.cream} />
      <circle cx="24" cy="38" r="2" fill={C.ink} {...N} />
      <circle cx="36" cy="38" r="2" fill={C.ink} {...N} />
      <path d="M28 46h4" stroke={C.pink} strokeWidth="3" />
    </>
  ),
  fox: () => (
    <>
      <path d="M8 10l14 8h20l14-8-4 22c0 14-10 24-20 24S12 46 12 32z" fill={C.orange} />
      <path d="M32 56c-6 0-10-8-12-16l12 6 12-6c-2 8-6 16-12 16z" fill={C.white} />
      <circle cx="23" cy="30" r="2.500" fill={C.ink} {...N} />
      <circle cx="41" cy="30" r="2.500" fill={C.ink} {...N} />
      <circle cx="32" cy="48" r="2.500" fill={C.ink} {...N} />
    </>
  ),
  bug: () => (
    <>
      <path d="M14 22L6 16M14 34H5M14 46l-8 6M50 22l8-6M50 34h9M50 46l8 6M26 12l-4-6M38 12l4-6" />
      <ellipse cx="32" cy="36" rx="18" ry="20" fill={C.red} />
      <path d="M14 26c6-12 30-12 36 0z" fill={C.ink} />
      <path d="M32 26v30" />
      <circle cx="24" cy="38" r="3" fill={C.ink} {...N} />
      <circle cx="40" cy="44" r="3" fill={C.ink} {...N} />
    </>
  ),
  mushroom: () => (
    <>
      <path d="M24 34h16l2 20c0 4-20 4-20 0z" fill={C.cream} />
      <path d="M6 34C6 18 18 8 32 8s26 10 26 26z" fill={C.red} />
      <circle cx="22" cy="22" r="4" fill={C.white} {...N} />
      <circle cx="40" cy="18" r="3" fill={C.white} {...N} />
      <circle cx="46" cy="28" r="2.500" fill={C.white} {...N} />
    </>
  ),

  // ---------- matter & energy ----------
  atom: () => (
    <>
      <ellipse cx="32" cy="32" rx="26" ry="10" stroke={C.deep} />
      <ellipse cx="32" cy="32" rx="26" ry="10" stroke={C.deep} transform="rotate(60 32 32)" />
      <ellipse cx="32" cy="32" rx="26" ry="10" stroke={C.deep} transform="rotate(120 32 32)" />
      <circle cx="32" cy="32" r="7" fill={C.red} />
      <circle cx="58" cy="32" r="3.500" fill={C.sun} />
      <circle cx="19" cy="9.500" r="3.500" fill={C.sun} />
      <circle cx="19" cy="54.500" r="3.500" fill={C.sun} />
    </>
  ),
  electron: () => (
    <>
      <circle cx="32" cy="32" r="24" stroke={C.dgrey} strokeDasharray="3 5" />
      <circle cx="32" cy="32" r="6" fill={C.red} />
      <circle cx="52" cy="18" r="8" fill={C.sun} />
      <path d="M48.500 18h7" strokeWidth="2.500" />
    </>
  ),
  proton: () => (
    <>
      <circle cx="26" cy="28" r="14" fill={C.red} />
      <path d="M20 28h12M26 22v12" stroke={C.white} strokeWidth="2.25" />
      <circle cx="42" cy="40" r="12" fill={C.grey} />
    </>
  ),
  molecule: () => (
    <>
      <path d="M32 26L16 44M32 26l16 18" strokeWidth="3.5" />
      <circle cx="32" cy="24" r="13" fill={C.red} />
      <circle cx="15" cy="45" r="9" fill={C.white} />
      <circle cx="49" cy="45" r="9" fill={C.white} />
    </>
  ),
  bond: () => (
    <>
      <path d="M22 28h20M22 36h20" strokeWidth="3.500" />
      <circle cx="16" cy="32" r="12" fill={C.water} />
      <circle cx="48" cy="32" r="12" fill={C.orange} />
    </>
  ),
  ion: () => (
    <>
      <circle cx="30" cy="36" r="20" fill={C.teal} />
      <circle cx="50" cy="14" r="9" fill={C.sun} />
      <path d="M46 14h8M50 10v8" strokeWidth="2.500" />
    </>
  ),
  flask: () => (
    <>
      <path d="M24 6h16M26 6v18L10 50c-2 4 0 8 5 8h34c5 0 7-4 5-8L38 24V6" fill={C.white} />
      <path d="M17 40h30l7 11c1 3 0 5-4 5H14c-4 0-5-2-4-5z" fill={C.leaf} />
      <circle cx="28" cy="48" r="2.500" fill={C.white} {...N} />
      <circle cx="38" cy="45" r="1.800" fill={C.white} {...N} />
    </>
  ),
  tube: () => (
    <>
      <path d="M22 6h20M25 6v40a7 7 0 0 0 14 0V6" fill={C.white} />
      <path d="M25 30h14v16a7 7 0 0 1-14 0z" fill={C.purple} />
    </>
  ),
  gas: () => (
    <>
      {[
        [16, 44, 7, C.sky],
        [34, 48, 9, C.sky],
        [50, 38, 6, C.sky],
        [24, 26, 8, C.sky],
        [42, 20, 7, C.sky],
        [30, 10, 4, C.sky],
      ].map(([x, y, r, f]) => (
        <circle key={`${x}${y}`} cx={x as number} cy={y as number} r={r as number} fill={f as string} />
      ))}
    </>
  ),
  solid: () => (
    <>
      <path d="M32 6l24 12v28L32 58 8 46V18z" fill={C.sky} />
      <path d="M8 18l24 12 24-12M32 30v28" />
    </>
  ),
  crystal: () => (
    <>
      <path d="M32 4l18 18-18 38L14 22z" fill={C.teal} />
      <path d="M14 22h36M32 4l-7 18 7 38 7-38z" stroke={C.white} strokeWidth="2" />
      <path d="M32 4l18 18-18 38L14 22z" />
    </>
  ),
  thermometer: () => (
    <>
      <path d="M26 10a6 6 0 0 1 12 0v26a12 12 0 1 1-12 0z" fill={C.white} />
      <circle cx="32" cy="46" r="7" fill={C.red} {...N} />
      <path d="M32 46V22" stroke={C.red} strokeWidth="3.5" />
      <path d="M44 14h6M44 22h6M44 30h6" strokeWidth="2" />
    </>
  ),
  ice: () => (
    <>
      <rect x="10" y="14" width="44" height="40" rx="8" fill={C.sky} />
      <path d="M18 24l10-4M18 34l16-6M40 46l8-3" stroke={C.white} strokeWidth="2.25" />
    </>
  ),
  magnet: () => (
    <>
      <path d="M10 10h14v22a8 8 0 0 0 16 0V10h14v22a22 22 0 0 1-44 0z" fill={C.red} />
      <path d="M10 10h14v10H10zM40 10h14v10H40z" fill={C.grey} />
    </>
  ),
  bolt: () => <path d="M36 4L10 36h18l-4 24 28-34H34z" fill={C.sun} />,
  bulb: () => (
    <>
      <path d="M32 6a18 18 0 0 0-10 33c2 2 3 4 3 7h14c0-3 1-5 3-7A18 18 0 0 0 32 6z" fill={C.sun} />
      <path d="M26 46h12v6a6 6 0 0 1-12 0z" fill={C.grey} />
      <path d="M27 30l5 6 5-6M32 36v10" stroke={C.sunDeep} strokeWidth="2" />
    </>
  ),
  battery: () => (
    <>
      <rect x="6" y="20" width="46" height="26" rx="5" fill={C.white} />
      <path d="M52 28h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4" fill={C.grey} />
      <rect x="10" y="24" width="24" height="18" rx="2" fill={C.leaf} {...N} />
      <path d="M18 33h8M22 29v8" stroke={C.white} strokeWidth="2.25" />
    </>
  ),
  plug: () => (
    <>
      <path d="M24 6v12M40 6v12" strokeWidth="3" />
      <path d="M16 18h32v10a16 16 0 0 1-32 0z" fill={C.grey} />
      <path d="M32 44v6c0 6-10 4-12 10" strokeWidth="3.500" />
    </>
  ),
  gear: () => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="27" y="4" width="10" height="12" rx="2" fill={C.grey} transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="19" fill={C.grey} />
      <circle cx="32" cy="32" r="8" fill={C.white} />
    </>
  ),
  wave: () => (
    <>
      <path d="M6 32h52" stroke={C.dgrey} strokeDasharray="2 5" strokeWidth="2" />
      <path d="M6 32c6-22 12-22 18 0s12 22 18 0 10-18 16-4" stroke={C.purple} strokeWidth="3" />
    </>
  ),
  sound: () => (
    <>
      <path d="M8 24h10l14-12v40L18 40H8z" fill={C.grey} />
      <path d="M40 24c4 4 4 12 0 16M46 16c8 8 8 24 0 32" stroke={C.deep} strokeWidth="3.500" />
    </>
  ),
  light: () => (
    <>
      <path d="M6 30l22 4" stroke={C.dgrey} strokeWidth="3" />
      <path d="M32 10l22 40H10z" fill={C.sky} />
      <path d="M40 30l20-8" stroke={C.red} strokeWidth="2.25" />
      <path d="M41 34l19-2" stroke={C.sun} strokeWidth="2.25" />
      <path d="M42 38l18 4" stroke={C.leaf} strokeWidth="2.25" />
      <path d="M43 42l17 10" stroke={C.deep} strokeWidth="2.25" />
    </>
  ),
  force: () => (
    <>
      <rect x="8" y="26" width="24" height="24" rx="4" fill={C.orange} />
      <path d="M4 52h56" stroke={C.dgrey} />
      <path d="M36 38h20M48 30l8 8-8 8" stroke={C.red} strokeWidth="3" />
    </>
  ),
  gravity: () => (
    <>
      <circle cx="32" cy="14" r="9" fill={C.red} />
      <path d="M32 28v16M24 38l8 8 8-8" stroke={C.deep} strokeWidth="3" />
      <path d="M6 56c14-6 38-6 52 0" fill={C.leaf} />
    </>
  ),
  speed: () => (
    <>
      <path d="M8 44a24 24 0 0 1 48 0z" fill={C.white} />
      <path d="M16 44a16 16 0 0 1 8-13M48 44a16 16 0 0 0-3-9" stroke={C.grey} strokeWidth="3" />
      <path d="M32 44l12-16" stroke={C.red} strokeWidth="3" />
      <circle cx="32" cy="44" r="4" fill={C.ink} {...N} />
    </>
  ),
  pressure: () => (
    <>
      <path d="M32 6v12M24 12l8 8 8-8M32 58V46M24 52l8-8 8 8M6 32h12M12 24l8 8-8 8M58 32H46M52 24l-8 8 8 8" stroke={C.red} strokeWidth="2.25" />
      <circle cx="32" cy="32" r="8" fill={C.sky} />
    </>
  ),
  spring: () => (
    <>
      <path d="M12 8h40M12 56h40" strokeWidth="3" />
      <path d="M32 8v4l-14 4 28 6-28 6 28 6-28 6 28 6-14 4v6" stroke={C.deep} strokeWidth="2.25" />
    </>
  ),
  energy: () => (
    <>
      <path d="M32 4l6 14 14-8-6 15 14 7-14 7 6 15-14-8-6 14-6-14-14 8 6-15L4 32l14-7-6-15 14 8z" fill={C.sun} />
      <path d="M34 20l-8 14h7l-3 10 9-14h-7z" fill={C.orange} />
    </>
  ),
  heat: () => (
    <>
      <path d="M18 54c-8-10 8-14 0-24s8-14 0-22M32 54c-8-10 8-14 0-24s8-14 0-22M46 54c-8-10 8-14 0-24s8-14 0-22" stroke={C.red} strokeWidth="3" />
    </>
  ),
  nuclear: () => (
    <>
      <circle cx="32" cy="32" r="26" fill={C.sun} />
      {[0, 120, 240].map((a) => (
        <path key={a} d="M32 26L22 9a26 26 0 0 1 20 0z" fill={C.ink} {...N} transform={`rotate(${a} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="4" fill={C.ink} {...N} />
    </>
  ),

  // ---------- money & work ----------
  coin: () => (
    <>
      <circle cx="32" cy="32" r="24" fill={C.sun} />
      <circle cx="32" cy="32" r="17" stroke={C.sunDeep} />
      <path d="M38 25c-2-3-12-4-12 2s12 3 12 9-10 5-13 2M32 18v4M32 42v4" strokeWidth="2.25" />
    </>
  ),
  cash: () => (
    <>
      <rect x="10" y="12" width="48" height="28" rx="4" fill={C.dleaf} />
      <rect x="4" y="22" width="48" height="28" rx="4" fill={C.leaf} />
      <circle cx="28" cy="36" r="8" fill="#D7E8CF" />
      <path d="M28 32v8" strokeWidth="2" />
    </>
  ),
  bank: () => (
    <>
      <path d="M32 6L6 22h52z" fill={C.cream} />
      <path d="M12 26v22M24 26v22M40 26v22M52 26v22" stroke={C.dgrey} strokeWidth="6" />
      <path d="M6 52h52v6H6z" fill={C.cream} />
      <circle cx="32" cy="16" r="2.500" fill={C.ink} {...N} />
    </>
  ),
  chartup: () => (
    <>
      <path d="M8 8v48h48" />
      <rect x="16" y="38" width="8" height="18" fill={C.water} />
      <rect x="29" y="28" width="8" height="28" fill={C.water} />
      <rect x="42" y="16" width="8" height="40" fill={C.leaf} />
      <path d="M14 30l14-10 10 4 14-14M44 10h8v8" stroke={C.dleaf} strokeWidth="2.25" />
    </>
  ),
  chartdown: () => (
    <>
      <path d="M8 8v48h48" />
      <rect x="16" y="18" width="8" height="38" fill={C.water} />
      <rect x="29" y="30" width="8" height="26" fill={C.water} />
      <rect x="42" y="42" width="8" height="14" fill={C.red} />
      <path d="M14 12l14 10 10-2 14 16M44 36h8v-8" stroke={C.dred} strokeWidth="2.25" />
    </>
  ),
  graph: () => (
    <>
      <path d="M8 8v48h48" />
      <path d="M12 16c10 26 22 34 42 36" stroke={C.red} strokeWidth="3.500" />
      <path d="M12 50c14-2 30-12 40-36" stroke={C.deep} strokeWidth="3.500" />
      <circle cx="33" cy="41" r="4" fill={C.sun} />
    </>
  ),
  scale: () => (
    <>
      <path d="M32 10v44M20 56h24M10 18l22-6 22 6" strokeWidth="2.25" />
      <path d="M10 18L3 36a8 8 0 0 0 14 0zM54 18l-7 18a8 8 0 0 0 14 0z" fill={C.sun} />
      <circle cx="32" cy="10" r="4" fill={C.grey} />
    </>
  ),
  ledger: () => (
    <>
      <rect x="10" y="6" width="44" height="52" rx="5" fill={C.white} />
      <path d="M32 16v36M16 16h32" strokeWidth="2.25" />
      <path d="M16 25h11M16 33h11M16 41h8M37 25h11M37 33h8" stroke={C.dgrey} strokeWidth="2.500" />
    </>
  ),
  receipt: () => (
    <>
      <path d="M12 6h40v52l-7-5-7 5-6-5-6 5-7-5-7 5z" fill={C.white} />
      <path d="M20 18h24M20 28h24M20 38h14" stroke={C.dgrey} />
    </>
  ),
  factory: () => (
    <>
      <path d="M6 58V30l16 10V30l16 10V30l16 10v18z" fill={C.grey} />
      <path d="M42 34V8h10v32" fill={C.red} />
      <path d="M48 4c2-4 8-2 8 2" stroke={C.dgrey} />
      <path d="M14 48h6M28 48h6M42 48h6" stroke={C.sun} strokeWidth="3.5" />
    </>
  ),
  store: () => (
    <>
      <path d="M10 26h44v32H10z" fill={C.cream} />
      <path d="M6 12h52l-2 14a7 7 0 0 1-12 0 7 7 0 0 1-12 0 7 7 0 0 1-12 0 7 7 0 0 1-12 0z" fill={C.red} />
      <path d="M26 58V40h12v18" fill={C.water} />
    </>
  ),
  cart: () => (
    <>
      <path d="M4 10h8l6 30h30l6-22H16" fill="none" strokeWidth="2.25" />
      <path d="M16 18h38l-6 22H18z" fill={C.sky} />
      <circle cx="22" cy="50" r="5" fill={C.grey} />
      <circle cx="44" cy="50" r="5" fill={C.grey} />
    </>
  ),
  piggy: () => (
    <>
      <path d="M20 46v10h8v-6h10v6h8V46" fill={C.pink} />
      <path d="M8 34c0-12 10-20 24-20 6 0 10 1 14 4l8-4-2 10c4 4 4 8 4 10l-6 2c-2 8-10 12-20 12-14 0-22-6-22-14z" fill={C.pink} />
      <circle cx="44" cy="30" r="2" fill={C.ink} {...N} />
      <path d="M26 14h10" strokeWidth="3" />
      <path d="M8 34c-4-2-4-6-2-8" />
    </>
  ),
  tag: () => (
    <>
      <path d="M6 30L30 6h24v24L30 54z" fill={C.sun} />
      <circle cx="44" cy="16" r="4" fill={C.white} />
      <path d="M22 30l10 10M30 24l8 8" strokeWidth="2" />
    </>
  ),
  handshake: () => (
    <>
      <path d="M4 22l12-4 14 6 6-4 12-2 12 4v20l-10 2-14 10c-4 2-8 0-10-2L12 42H4z" fill={C.sand} />
      <path d="M30 24l-8 10c2 4 8 4 10 0l4-4 12 12M28 46l4 4M34 42l4 4" />
    </>
  ),
  briefcase: () => (
    <>
      <path d="M24 16v-6h16v6" strokeWidth="2.25" />
      <rect x="6" y="16" width="52" height="38" rx="6" fill={C.soil} />
      <path d="M6 32h52" />
      <rect x="27" y="28" width="10" height="8" rx="2" fill={C.sun} />
    </>
  ),
  truck: () => (
    <>
      <rect x="4" y="16" width="34" height="28" rx="3" fill={C.water} />
      <path d="M38 24h12l10 10v10H38z" fill={C.grey} />
      <circle cx="18" cy="48" r="6" fill={C.ink} />
      <circle cx="46" cy="48" r="6" fill={C.ink} />
    </>
  ),
  ship: () => (
    <>
      <path d="M32 6v32M32 10l18 24H32z" fill={C.white} />
      <path d="M32 14L18 34h14z" fill={C.red} />
      <path d="M6 40h52l-8 14H14z" fill={C.soil} />
      <path d="M4 58c6-4 10-4 14 0s10 4 14 0 10-4 14 0 10 4 14 0" stroke={C.deep} />
    </>
  ),

  // ---------- people, power, time ----------
  crown: () => (
    <>
      <path d="M8 48l-4-30 16 12 12-20 12 20 16-12-4 30z" fill={C.sun} />
      <path d="M8 48h48v8H8z" fill={C.sunDeep} />
      <circle cx="32" cy="38" r="4" fill={C.red} />
    </>
  ),
  scroll: () => (
    <>
      <path d="M14 10h36v40a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill={C.cream} />
      <path d="M8 10a6 6 0 0 1 12 0v6H8zM44 50a6 6 0 0 0 12 0v-4H44" fill={C.sand} />
      <path d="M22 22h20M22 30h20M22 38h12" stroke={C.dsoil} strokeWidth="2" />
    </>
  ),
  book: () => (
    <>
      <path d="M6 14c8-4 18-4 26 2v40c-8-6-18-6-26-2z" fill={C.water} />
      <path d="M58 14c-8-4-18-4-26 2v40c8-6 18-6 26-2z" fill={C.sky} />
      <path d="M12 24c5-2 10-2 14 0M12 32c5-2 10-2 14 0M38 24c4-2 9-2 14 0M38 32c4-2 9-2 14 0" stroke={C.white} strokeWidth="2" />
    </>
  ),
  gavel: () => (
    <>
      <rect x="20" y="6" width="30" height="16" rx="4" fill={C.soil} transform="rotate(40 35 14)" />
      <path d="M30 28L10 48" stroke={C.dsoil} strokeWidth="6" />
      <path d="M30 56h28M36 50h16v6H36z" fill={C.grey} />
    </>
  ),
  flag: () => (
    <>
      <path d="M12 6v52" strokeWidth="3" />
      <path d="M12 10c10-6 16 6 26 0s14 0 18 2v24c-4-2-8-8-18-2s-16-6-26 0z" fill={C.red} />
    </>
  ),
  government: () => (
    <>
      <path d="M22 26a10 10 0 0 1 20 0z" fill={C.sky} />
      <path d="M32 16V6M32 6l8 3-8 3" stroke={C.red} />
      <path d="M8 26h48v8H8z" fill={C.cream} />
      <path d="M14 34v16M26 34v16M38 34v16M50 34v16" stroke={C.dgrey} strokeWidth="3.5" />
      <path d="M4 50h56v8H4z" fill={C.cream} />
    </>
  ),
  vote: () => (
    <>
      <path d="M22 6h20v22H22z" fill={C.white} />
      <path d="M27 16l4 4 7-8" stroke={C.dleaf} strokeWidth="2.25" />
      <path d="M6 28h52v28H6z" fill={C.water} />
      <path d="M18 28h28" strokeWidth="3.5" />
    </>
  ),
  sword: () => (
    <>
      <path d="M48 4l8 2 2 8-28 28-10-10z" fill={C.grey} />
      <path d="M14 30l20 20M24 40L8 56" strokeWidth="3.5" stroke={C.soil} />
      <circle cx="8" cy="56" r="3" fill={C.sun} />
    </>
  ),
  shield: () => (
    <>
      <path d="M32 4l24 8v18c0 14-10 24-24 30C18 54 8 44 8 30V12z" fill={C.water} />
      <path d="M22 30l8 8 14-16" stroke={C.white} strokeWidth="3" />
    </>
  ),
  castle: () => (
    <>
      <path d="M8 58V14h8v8h8v-8h8v8h8v-8h8v8h8v36z" fill={C.grey} />
      <path d="M26 58V44a6 6 0 0 1 12 0v14" fill={C.dsoil} />
      <path d="M16 32h6M42 32h6" strokeWidth="3" />
    </>
  ),
  house: () => (
    <>
      <path d="M12 30h40v28H12z" fill={C.cream} />
      <path d="M4 32L32 6l28 26z" fill={C.red} />
      <path d="M27 58V42h10v16" fill={C.soil} />
    </>
  ),
  city: () => (
    <>
      <rect x="6" y="26" width="16" height="32" fill={C.sky} />
      <rect x="22" y="8" width="20" height="50" fill={C.water} />
      <rect x="42" y="20" width="16" height="38" fill={C.grey} />
      <path d="M28 16h8M28 26h8M28 36h8M28 46h8M11 34h6M11 44h6M47 30h6M47 40h6" stroke={C.white} strokeWidth="2.25" />
    </>
  ),
  globe: () => (
    <>
      <circle cx="32" cy="28" r="22" fill={C.sky} />
      <path d="M10 28h44M32 6c-10 8-10 36 0 44M32 6c10 8 10 36 0 44M14 16c10 4 26 4 36 0M14 40c10-4 26-4 36 0" stroke={C.deep} strokeWidth="2" />
      <path d="M32 50v8M20 58h24" strokeWidth="2.25" />
    </>
  ),
  map: () => (
    <>
      <path d="M4 14l18-6 20 6 18-6v42l-18 6-20-6-18 6z" fill={C.cream} />
      <path d="M22 8v42M42 14v42" stroke={C.sand} />
      <path d="M32 40c-6-8-9-12-9-17a9 9 0 0 1 18 0c0 5-3 9-9 17z" fill={C.red} />
      <circle cx="32" cy="23" r="3" fill={C.white} {...N} />
    </>
  ),
  clock: () => (
    <>
      <circle cx="32" cy="32" r="25" fill={C.white} />
      <path d="M32 16v16l10 8" strokeWidth="3.500" />
      <path d="M32 9v3M32 52v3M9 32h3M52 32h3" stroke={C.dgrey} />
    </>
  ),
  calendar: () => (
    <>
      <rect x="6" y="12" width="52" height="46" rx="6" fill={C.white} />
      <path d="M6 18a6 6 0 0 1 6-6h40a6 6 0 0 1 6 6v8H6z" fill={C.red} />
      <path d="M20 6v10M44 6v10" strokeWidth="3" />
      <path d="M16 36h6M29 36h6M42 36h6M16 46h6M29 46h6" stroke={C.dgrey} strokeWidth="3" />
    </>
  ),
  hourglass: () => (
    <>
      <path d="M14 6h36M14 58h36" strokeWidth="3" />
      <path d="M18 6c0 16 14 18 14 26S18 42 18 58h28c0-16-14-18-14-26S46 22 46 6z" fill={C.white} />
      <path d="M24 16h16c-2 6-8 8-8 12-0-4-6-6-8-12zM22 56c2-8 8-8 10-12 2 4 8 4 10 12z" fill={C.sun} {...N} />
    </>
  ),
  speech: () => (
    <>
      <path d="M8 10h48a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H30L16 56V44H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill={C.white} />
      <path d="M16 22h32M16 32h20" stroke={C.dgrey} strokeWidth="2.25" />
    </>
  ),
  news: () => (
    <>
      <rect x="6" y="10" width="52" height="44" rx="4" fill={C.white} />
      <rect x="12" y="16" width="18" height="14" fill={C.water} {...N} />
      <path d="M36 18h16M36 26h16M12 36h40M12 44h40" stroke={C.dgrey} strokeWidth="2.500" />
    </>
  ),
  school: () => (
    <>
      <path d="M4 24l28-14 28 14-28 14z" fill={C.ink} />
      <path d="M16 31v14c8 8 24 8 32 0V31" fill={C.deep} />
      <path d="M58 25v18" stroke={C.sun} strokeWidth="2.25" />
    </>
  ),
  music: () => (
    <>
      <path d="M22 46V12l30-6v34" strokeWidth="2.25" />
      <path d="M22 22l30-6" strokeWidth="3.5" />
      <ellipse cx="15" cy="47" rx="8" ry="6" fill={C.purple} />
      <ellipse cx="45" cy="41" rx="8" ry="6" fill={C.purple} />
    </>
  ),
  art: () => (
    <>
      <path d="M32 6C16 6 6 18 6 32s10 26 24 26c6 0 4-8 8-10s20 2 20-14S48 6 32 6z" fill={C.cream} />
      <circle cx="20" cy="24" r="5" fill={C.red} />
      <circle cx="34" cy="16" r="5" fill={C.sun} />
      <circle cx="47" cy="26" r="5" fill={C.water} />
      <circle cx="18" cy="40" r="5" fill={C.leaf} />
    </>
  ),
  pill: () => (
    <>
      <rect x="4" y="22" width="56" height="22" rx="11" fill={C.white} transform="rotate(-35 32 33)" />
      <path d="M32 22l12 18" />
      <path d="M11 44a11 11 0 0 0 18 9l15-11-12-18-18 13a11 11 0 0 0-3 7z" fill={C.red} />
    </>
  ),
  hospital: () => (
    <>
      <rect x="8" y="10" width="48" height="48" rx="6" fill={C.white} />
      <path d="M32 20v24M20 32h24" stroke={C.red} strokeWidth="8" />
    </>
  ),

  // ---------- tech & maths ----------
  computer: () => (
    <>
      <rect x="6" y="8" width="52" height="36" rx="5" fill={C.sky} />
      <path d="M24 56h16M32 44v12" strokeWidth="3" />
      <path d="M16 20l6 6-6 6M28 32h10" stroke={C.deep} strokeWidth="2.25" />
    </>
  ),
  chip: () => (
    <>
      <path d="M22 4v10M32 4v10M42 4v10M22 50v10M32 50v10M42 50v10M4 22h10M4 32h10M4 42h10M50 22h10M50 32h10M50 42h10" strokeWidth="2.25" />
      <rect x="14" y="14" width="36" height="36" rx="5" fill={C.dleaf} />
      <rect x="24" y="24" width="16" height="16" rx="2" fill={C.sun} />
    </>
  ),
  network: () => (
    <>
      <path d="M32 14L12 46M32 14l20 32M12 46h40M32 14v20M32 34L12 46M32 34l20 12" stroke={C.dgrey} />
      <circle cx="32" cy="12" r="7" fill={C.water} />
      <circle cx="12" cy="48" r="7" fill={C.leaf} />
      <circle cx="52" cy="48" r="7" fill={C.orange} />
      <circle cx="32" cy="35" r="6" fill={C.purple} />
    </>
  ),
  database: () => (
    <>
      <path d="M10 14v36c0 5 10 8 22 8s22-3 22-8V14" fill={C.sky} />
      <ellipse cx="32" cy="14" rx="22" ry="8" fill={C.water} />
      <path d="M10 26c0 5 10 8 22 8s22-3 22-8M10 38c0 5 10 8 22 8s22-3 22-8" />
    </>
  ),
  code: () => (
    <>
      <rect x="4" y="10" width="56" height="44" rx="6" fill={C.ink} />
      <path d="M22 24l-8 8 8 8M42 24l8 8-8 8M36 20l-8 24" stroke={C.leaf} strokeWidth="2.25" />
    </>
  ),
  lock: () => (
    <>
      <path d="M20 28V18a12 12 0 0 1 24 0v10" strokeWidth="3" />
      <rect x="10" y="28" width="44" height="30" rx="6" fill={C.sun} />
      <circle cx="32" cy="40" r="4" fill={C.ink} {...N} />
      <path d="M32 42v8" strokeWidth="2.25" />
    </>
  ),
  key: () => (
    <>
      <circle cx="20" cy="22" r="14" fill={C.sun} />
      <circle cx="17" cy="19" r="4" fill={C.white} />
      <path d="M30 32l24 24M46 48l6-6M40 42l5-5" strokeWidth="3" stroke={C.sunDeep} />
    </>
  ),
  robot: () => (
    <>
      <path d="M32 4v8" strokeWidth="2.25" />
      <circle cx="32" cy="5" r="3" fill={C.red} />
      <rect x="10" y="12" width="44" height="34" rx="8" fill={C.grey} />
      <circle cx="23" cy="27" r="5" fill={C.water} />
      <circle cx="41" cy="27" r="5" fill={C.water} />
      <path d="M24 38h16M20 46v10h24V46" />
    </>
  ),
  phone: () => (
    <>
      <rect x="16" y="4" width="32" height="56" rx="7" fill={C.ink} />
      <rect x="20" y="10" width="24" height="38" rx="2" fill={C.sky} {...N} />
      <circle cx="32" cy="54" r="2.500" fill={C.white} {...N} />
    </>
  ),
  cloudnet: () => (
    <>
      <path d={cloudPath} fill={C.sky} transform="translate(0 -10)" />
      <path d="M22 42v8M32 42v14M42 42v8" stroke={C.deep} strokeWidth="2.25" />
      <circle cx="22" cy="52" r="3" fill={C.water} />
      <circle cx="32" cy="58" r="3" fill={C.water} />
      <circle cx="42" cy="52" r="3" fill={C.water} />
    </>
  ),
  calc: () => (
    <>
      <rect x="10" y="4" width="44" height="56" rx="7" fill={C.grey} />
      <rect x="16" y="10" width="32" height="12" rx="2" fill={C.white} />
      {[30, 40, 50].flatMap((y) => [20, 32, 44].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.500" fill={x === 44 ? C.orange : C.white} {...N} />))}
    </>
  ),
  triangle: () => (
    <>
      <path d="M8 54h48V10z" fill={C.sky} />
      <path d="M46 54v-10h10" />
      <path d="M18 54a12 12 0 0 0-3-7" stroke={C.red} />
    </>
  ),
  ruler: () => (
    <>
      <rect x="4" y="22" width="56" height="20" rx="3" fill={C.sun} transform="rotate(-30 32 32)" />
      <path d="M17 34l3 5M24 30l4 7M31 26l3 5M38 22l4 7M45 18l3 5" strokeWidth="2" />
    </>
  ),
  dice: () => (
    <>
      <rect x="8" y="8" width="48" height="48" rx="10" fill={C.white} />
      {[
        [20, 20],
        [44, 20],
        [32, 32],
        [20, 44],
        [44, 44],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={C.red} {...N} />
      ))}
    </>
  ),
  pie: () => (
    <>
      <circle cx="32" cy="32" r="25" fill={C.water} />
      <path d="M32 32V7a25 25 0 0 1 22 37z" fill={C.sun} />
      <path d="M32 32l22 12a25 25 0 0 1-30 12z" fill={C.red} />
    </>
  ),
  sigma: () => (
    <>
      <rect x="6" y="6" width="52" height="52" rx="12" fill={C.cream} />
      <path d="M44 20v-4H20l14 16-14 16h24v-4" strokeWidth="3" />
    </>
  ),
  function: () => (
    <>
      <rect x="6" y="6" width="52" height="52" rx="12" fill={C.sky} />
      <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="900" fontStyle="italic" fill={C.ink} stroke="none">
        f(x)
      </text>
    </>
  ),

  // ---------- ideas ----------
  cycle: () => (
    <>
      <path d="M50 22A20 20 0 0 0 14 24M14 42a20 20 0 0 0 36-2" stroke={C.dleaf} strokeWidth="3.5" />
      <path d="M8 14l5 12 12-4zM56 50l-5-12-12 4z" fill={C.dleaf} stroke={C.dleaf} />
    </>
  ),
  arrowup: () => (
    <>
      <circle cx="32" cy="32" r="26" fill="#D7E8CF" />
      <path d="M32 48V18M20 30l12-12 12 12" stroke={C.dleaf} strokeWidth="6" />
    </>
  ),
  arrowdown: () => (
    <>
      <circle cx="32" cy="32" r="26" fill="#F4DAD5" />
      <path d="M32 16v30M20 34l12 12 12-12" stroke={C.dred} strokeWidth="6" />
    </>
  ),
  question: () => (
    <>
      <circle cx="32" cy="32" r="26" fill={C.purple} />
      <path d="M24 24c0-10 16-10 16 0 0 6-8 6-8 14" stroke={C.white} strokeWidth="3.5" />
      <circle cx="32" cy="47" r="3" fill={C.white} {...N} />
    </>
  ),
  target: () => (
    <>
      <circle cx="30" cy="34" r="24" fill={C.white} />
      <circle cx="30" cy="34" r="16" fill={C.red} />
      <circle cx="30" cy="34" r="8" fill={C.white} />
      <path d="M30 34L54 10M54 10v8M54 10h-8" strokeWidth="2.25" />
    </>
  ),
  puzzle: () => (
    <path d="M10 22h14c-4-10 12-10 8 0h14v12c10-4 10 12 0 8v14H32c4-10-12-10-8 0H10V42c10 4 10-12 0-8z" fill={C.leaf} />
  ),
  link: () => (
    <>
      <rect x="4" y="22" width="32" height="20" rx="10" stroke={C.deep} strokeWidth="6" />
      <rect x="28" y="22" width="32" height="20" rx="10" stroke={C.sunDeep} strokeWidth="6" />
    </>
  ),
  warning: () => (
    <>
      <path d="M32 6l28 50H4z" fill={C.sun} />
      <path d="M32 24v16" strokeWidth="3.5" />
      <circle cx="32" cy="48" r="3" fill={C.ink} {...N} />
    </>
  ),
  check: () => (
    <>
      <circle cx="32" cy="32" r="26" fill={C.leaf} />
      <path d="M19 33l9 9 17-19" stroke={C.white} strokeWidth="6" />
    </>
  ),
  cross: () => (
    <>
      <circle cx="32" cy="32" r="26" fill={C.red} />
      <path d="M22 22l20 20M42 22L22 42" stroke={C.white} strokeWidth="6" />
    </>
  ),
  layers: () => (
    <>
      <path d="M32 34L6 46l26 12 26-12z" fill={C.deep} />
      <path d="M32 22L6 34l26 12 26-12z" fill={C.water} />
      <path d="M32 8L6 20l26 12 26-12z" fill={C.sky} />
    </>
  ),
  box: () => (
    <>
      <path d="M32 6l24 12v28L32 58 8 46V18z" fill={C.sand} />
      <path d="M8 18l24 12 24-12M32 30v28M20 12l24 12" />
    </>
  ),
  food: () => (
    <>
      <path d="M32 18c-10-8-24-2-24 14 0 14 10 26 16 26 4 0 4-2 8-2s4 2 8 2c6 0 16-12 16-26 0-16-14-22-24-14z" fill={C.red} />
      <path d="M32 18c0-6 2-10 6-12" strokeWidth="2.25" />
      <path d="M36 12c6-6 12-4 14-2-2 6-8 8-14 2z" fill={C.leaf} />
    </>
  ),
  sugar: () => (
    <>
      <path d="M32 6l22 13v26L32 58 10 45V19z" fill={C.cream} />
      <path d="M32 14l15 9v18l-15 9-15-9V23z" stroke={C.sunDeep} />
      <circle cx="32" cy="6" r="4" fill={C.red} />
      <circle cx="54" cy="45" r="4" fill={C.red} />
      <circle cx="10" cy="45" r="4" fill={C.red} />
    </>
  ),
  oil: () => (
    <>
      <path d="M14 20h36v32a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill={C.ink} />
      <path d="M14 30h36M14 44h36" stroke={C.dgrey} />
      <path d="M22 20v-8h14v8M36 14h10l4 6" fill={C.grey} />
    </>
  ),
  recycle: () => (
    <>
      <path d="M26 12l6-8 12 18M50 30l6 12H36M14 30L6 44h18" stroke={C.dleaf} strokeWidth="3.5" />
      <path d="M40 16l6 8-10 2zM40 36l-6 6 6 6zM18 22l-8 4 8 8z" fill={C.dleaf} stroke={C.dleaf} />
    </>
  ),
  trash: () => (
    <>
      <path d="M12 16h40l-4 40a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4z" fill={C.grey} />
      <path d="M8 16h48M24 16V8h16v8M26 26v24M38 26v24" strokeWidth="2.25" />
    </>
  ),
};

export type GlyphId = keyof typeof GLYPHS;

/** One drawn picture. `name` is a glyph id; unknown names draw a lettered blob. */
export function Glyph({ name, label = "", tint, size, className, title }: { name: string; label?: string; tint?: string; size?: number; className?: string; title?: string }) {
  const draw = GLYPHS[name];
  const chem = !draw && name.startsWith("chem:") ? name.slice(5) : null;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`art-svg${className ? ` ${className}` : ""}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <g {...INK}>{draw ? draw() : chem ? <ChemBall text={chem} fill={tint} /> : <Monogram text={label || name} fill={tint} />}</g>
    </svg>
  );
}

/** The same drawing as SVG children, for placing inside a bigger picture. */
export function GlyphAt({ name, label = "", x, y, size, tint }: { name: string; label?: string; x: number; y: number; size: number; tint?: string }) {
  const draw = GLYPHS[name];
  const chem = !draw && name.startsWith("chem:") ? name.slice(5) : null;
  const s = size / 64;
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${s})`} {...INK} strokeWidth={Math.min(4, 2.5 / Math.max(s, 0.6))}>
      {draw ? draw() : chem ? <ChemBall text={chem} fill={tint} /> : <Monogram text={label || name} fill={tint} />}
    </g>
  );
}
