"use client";
// Lin & Ky, Linkly's two study buddies. Lin (blue) asks the questions; Ky (yellow) cheers.
// Each has a ring growing from its head; side by side the rings hook together, like linked ideas.
// Every part moves on its own small SMIL loop (breathe, blink, ring sway, cheer hop). Motion is off
// for reduced-motion users and at small sizes.
import { useId, useSyncExternalStore } from "react";

export type BuddyMood = "happy" | "thinking" | "teach" | "wink" | "oops" | "cheer" | "sleepy";
type Kind = "lin" | "ky";
type Sprout = "up" | "right" | "left";

const INK = "#22203A";
const LOOKS = {
  lin: { body: "var(--lin)", shade: "var(--lin-shade)", blush: "#FFA3CF", blushOp: 0.75, top: 46, eyeY: 90, dx: 13, blink: 4.6, breath: 3.2, path: "M60 46 C87 46 102 68 102 96 C102 122 84 136 60 136 C36 136 18 122 18 96 C18 68 33 46 60 46 Z" },
  ky: { body: "var(--ky)", shade: "var(--ky-shade)", blush: "#FF7E8E", blushOp: 0.5, top: 58, eyeY: 98, dx: 15, blink: 5.3, breath: 2.8, path: "M60 58 C89 58 106 76 106 100 C106 124 86 136 60 136 C34 136 14 124 14 100 C14 76 31 58 60 58 Z" },
} as const;

const reducedQuery = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(reducedQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(reducedQuery).matches, () => false);
}

const EASE2 = { calcMode: "spline", keySplines: "0.45 0 0.55 1;0.45 0 0.55 1" } as const;

function star(x: number, y: number, r: number) {
  const k = r * 0.3;
  return `M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`;
}

interface Timing {
  breathDur: string;
  begin: string;
  jump: string;
}

function Character({ kind, mood, sprout, x, motion, delay, clip, timing }: { kind: Kind; mood: BuddyMood; sprout: Sprout; x: number; motion: boolean; delay: number; clip: string; timing?: Timing }) {
  const c = LOOKS[kind];
  const t = c.top;
  const ey = c.eyeY;
  const dir = sprout === "left" || (sprout === "up" && kind === "ky") ? -1 : 1;
  const at = (s: number) => `${(delay + s).toFixed(2)}s`;
  const L = 60 - c.dx;
  const R = 60 + c.dx;
  const cheer = mood === "cheer";
  const sleepy = mood === "sleepy";

  let ex = 0;
  let ey2 = 0;
  let ry = 8.6;
  if (mood === "thinking") {
    ex = 2.2;
    ey2 = -2.4;
  }
  if (mood === "oops") ry = 9.8;
  const eyeL = !(cheer || sleepy);
  const eyeR = !(cheer || sleepy || mood === "wink");
  const lid = (x0: number) => (sleepy ? `M${x0 - 7} ${ey - 1}q7 6 14 0` : `M${x0 - 7} ${ey + 1}q7 -9 14 0`);
  const my = ey + 12;
  const grin = cheer || (kind === "ky" && mood === "happy");
  let smile = `M54 ${my - 1}q6 6 12 0`;
  if (mood === "thinking") smile = `M56 ${my + 1}q5 -2 9 -1`;
  if (sleepy) smile = `M57 ${my}q3 2 6 0`;

  let armL = "translate(22 112) rotate(32)";
  let armR = "translate(98 112) rotate(-32)";
  let armLSwing: string | null = null;
  let armRSwing: string | null = null;
  let armDur = "1s";
  if (cheer) {
    armL = "translate(18 80) rotate(-28)";
    armR = "translate(102 80) rotate(28)";
    armLSwing = "-10 28 92;10 28 92;-10 28 92";
    armRSwing = "10 92 92;-10 92 92;10 92 92";
    armDur = "0.9s";
  }
  if (mood === "teach") {
    armR = "translate(106 74) rotate(32)";
    armRSwing = "-7 94 90;7 94 90;-7 94 90";
    armDur = "1.6s";
  }

  let stem = `M60 ${t + 2} C60 ${t - 8} ${60 + dir * 3} ${t - 14} ${60 + dir * 8} ${t - 17}`;
  let ringX = 60 + dir * 13;
  let ringY = t - 23;
  if (sleepy) {
    stem = `M60 ${t + 2} C60 ${t - 10} ${60 + dir * 12} ${t - 14} ${60 + dir * 19} ${t - 9}`;
    ringX = 60 + dir * 25;
    ringY = t - 4;
  }
  if (sprout === "right") {
    stem = "M60 48 C61 34 76 26 96 25";
    ringX = 103;
    ringY = 24;
  }
  if (sprout === "left") {
    stem = "M60 60 C59 42 44 28 25 25";
    ringX = 15;
    ringY = 24;
  }
  const linked = sprout !== "up";
  const breathDur = timing?.breathDur ?? `${sleepy ? 4.6 : c.breath}s`;
  const breathBegin = timing?.begin ?? at(0);
  const jump = timing?.jump ?? (cheer ? "0 0;0 -7;0 0" : null);

  return (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx="60" cy="141" rx="34" ry="4.5" fill="#22203A" opacity="0.08" />
      <g>
        {motion && jump && <animateTransform attributeName="transform" type="translate" values={jump} dur="0.9s" begin={breathBegin} repeatCount="indefinite" {...EASE2} />}
        <ellipse cx="45" cy="136" rx="11" ry="6.5" fill={c.shade} />
        <ellipse cx="75" cy="136" rx="11" ry="6.5" fill={c.shade} />
        <g>
          {motion && mood === "oops" && (
            <animateTransform attributeName="transform" type="rotate" values="0 60 136;-3 60 136;3 60 136;-2 60 136;0 60 136;0 60 136" keyTimes="0;0.05;0.1;0.15;0.2;1" dur="3s" begin={at(0.3)} repeatCount="indefinite" />
          )}
          <g transform="translate(60 136)">
            <g>
              {motion && <animateTransform attributeName="transform" type="scale" values="1 1;0.985 1.025;1 1" dur={breathDur} begin={breathBegin} repeatCount="indefinite" {...EASE2} />}
              <g transform="translate(-60 -136)">
                <g>
                  {motion && !linked && (
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      values={dir > 0 ? `-4 60 ${t};4 60 ${t};-4 60 ${t}` : `4 60 ${t};-4 60 ${t};4 60 ${t}`}
                      dur="3.6s"
                      begin={at(0.2)}
                      repeatCount="indefinite"
                      {...EASE2}
                    />
                  )}
                  <path d={stem} fill="none" stroke={c.shade} strokeWidth="5.5" strokeLinecap="round" />
                  <circle cx={ringX} cy={ringY} r="8.5" fill="none" stroke={c.shade} strokeWidth="5.5" />
                </g>
                <g>
                  {motion && armLSwing && <animateTransform attributeName="transform" type="rotate" values={armLSwing} dur={armDur} begin={at(0)} repeatCount="indefinite" {...EASE2} />}
                  <ellipse cx="0" cy="0" rx="8" ry="11.5" fill={c.shade} transform={armL} />
                </g>
                <g>
                  {motion && armRSwing && <animateTransform attributeName="transform" type="rotate" values={armRSwing} dur={armDur} begin={at(0)} repeatCount="indefinite" {...EASE2} />}
                  <ellipse cx="0" cy="0" rx="8" ry="11.5" fill={c.shade} transform={armR} />
                </g>
                <clipPath id={clip}>
                  <path d={c.path} />
                </clipPath>
                <path d={c.path} fill={c.shade} />
                <g clipPath={`url(#${clip})`}>
                  <path d={c.path} fill={c.body} transform="translate(-7 -7)" />
                </g>
                <ellipse cx="38" cy={t + 18} rx="9" ry="5" fill="#FFFFFF" opacity="0.4" transform={`rotate(-32 38 ${t + 18})`} />
                <ellipse cx={L - 10} cy={ey + 12} rx="7" ry="4" fill={c.blush} opacity={c.blushOp} />
                <ellipse cx={R + 10} cy={ey + 12} rx="7" ry="4" fill={c.blush} opacity={c.blushOp} />
                <g transform={`translate(60 ${ey})`}>
                  <g>
                    {motion && (eyeL || eyeR) && (
                      <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.12;1 1;1 1" keyTimes="0;0.9;0.94;0.98;1" dur={`${c.blink}s`} begin={at(0.8)} repeatCount="indefinite" />
                    )}
                    <g transform={`translate(-60 -${ey})`}>
                      {eyeL && <Eye x={L + ex} y={ey + ey2} ry={ry} />}
                      {eyeR && <Eye x={R + ex} y={ey + ey2} ry={ry} />}
                    </g>
                  </g>
                </g>
                {!eyeL && <path d={lid(L)} fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />}
                {!eyeR && <path d={lid(R)} fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" />}
                {grin ? (
                  <>
                    <path d={`M52 ${my - 1}h16a8 8 0 0 1 -16 0z`} fill={INK} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
                    <path d={`M56 ${my + 4.4}Q60 ${my + 2.4} 64 ${my + 4.4}Q62.4 ${my + 6.3} 60 ${my + 6.3}Q57.6 ${my + 6.3} 56 ${my + 4.4}Z`} fill="#FF6F91" />
                  </>
                ) : mood === "oops" ? (
                  <ellipse cx="60" cy={my + 2} rx="3.4" ry="4" fill={INK} />
                ) : (
                  <path d={smile} fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
                )}
                {mood === "oops" && <path d={`M98 ${t + 18}c3.5 6 5 9 5 11a5 5 0 0 1 -10 0c0-2 1.5-5 5-11z`} fill="#7CC4F2" />}
              </g>
            </g>
          </g>
        </g>
        {cheer && (
          <g fill="#FFB020">
            {[star(ringX + 14, ringY - 10, 6), star(12, t + 4, 4.5), star(110, t + 12, 3.5)].map((d, i) => (
              <path key={i} d={d}>
                {motion && <animate attributeName="opacity" values={i === 1 ? "1;0.35;1" : "0.35;1;0.35"} dur={`${1.3 - i * 0.2}s`} begin={at(0)} repeatCount="indefinite" />}
              </path>
            ))}
          </g>
        )}
        {mood === "thinking" && (
          <g fill="#8A86A8">
            {[
              [60 - dir * 26, t - 4, 2.6],
              [60 - dir * 34, t - 12, 3.4],
              [60 - dir * 44, t - 22, 4.4],
            ].map(([cx, cy, r], i) => (
              <circle key={i} cx={cx} cy={cy} r={r}>
                {motion && <animate attributeName="opacity" values="0.25;1;0.25" dur="1.5s" begin={at(i * 0.3)} repeatCount="indefinite" />}
              </circle>
            ))}
          </g>
        )}
        {sleepy && (
          <g fill="#8A86A8" fontWeight="900" fontFamily="system-ui, sans-serif">
            {motion && <animateTransform attributeName="transform" type="translate" values="0 0;-3 -7" dur="3s" begin={at(0)} repeatCount="indefinite" />}
            {motion && <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.2;0.7;1" dur="3s" begin={at(0)} repeatCount="indefinite" />}
            <text x={60 - dir * 30} y={t + 6} fontSize="14">
              z
            </text>
            <text x={60 - dir * 40} y={t - 6} fontSize="10">
              z
            </text>
          </g>
        )}
      </g>
    </g>
  );
}

function Eye({ x, y, ry }: { x: number; y: number; ry: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx="6.8" ry={ry} fill={INK} />
      <circle cx={x + 2.4} cy={y - 3.3} r="2.7" fill="#FFFFFF" />
      <circle cx={x - 2.3} cy={y + 3.5} r="1.2" fill="#FFFFFF" />
    </>
  );
}

/**
 * Lin, Ky, or both linked together. `size` is the height in px.
 * `title` makes it an announced image; without one it's decoration.
 */
export function Buddy({
  who = "lin",
  mood = "happy",
  moodKy,
  size = 120,
  motion = true,
  delay = 0,
  title,
  className,
}: {
  who?: "lin" | "ky" | "duo";
  mood?: BuddyMood;
  moodKy?: BuddyMood;
  size?: number;
  motion?: boolean;
  delay?: number;
  title?: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduced = useReducedMotion();
  const moving = motion && !reduced && size >= 40;
  const duo = who === "duo";
  const vbW = duo ? 224 : 120;
  const width = Math.round((size * vbW) / 152);
  const timing: Timing | undefined = duo
    ? { breathDur: `${mood === "sleepy" ? 4.6 : 3.2}s`, begin: `${delay.toFixed(2)}s`, jump: mood === "cheer" || moodKy === "cheer" ? "0 0;0 -7;0 0" : "0 0;0 0" }
    : undefined;
  // The bit of Lin's ring that passes over Ky's, so the two read as hooked.
  const r = 8.5;
  const a1 = (25 * Math.PI) / 180;
  const a2 = (75 * Math.PI) / 180;
  const over = `M${(103 + r * Math.cos(a1)).toFixed(2)} ${(24 + r * Math.sin(a1)).toFixed(2)} A8.5 8.5 0 0 1 ${(103 + r * Math.cos(a2)).toFixed(2)} ${(24 + r * Math.sin(a2)).toFixed(2)}`;
  return (
    <svg
      width={width}
      height={size}
      viewBox={`0 -4 ${vbW} 152`}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={className}
      style={{ overflow: "visible", flexShrink: 0, width: `${width / 16}rem`, height: `${size / 16}rem` }}
    >
      {duo ? (
        <>
          <Character kind="lin" mood={mood} sprout="right" x={0} motion={moving} delay={delay} clip={`${id}l`} timing={timing} />
          <Character kind="ky" mood={moodKy ?? mood} sprout="left" x={100} motion={moving} delay={delay} clip={`${id}k`} timing={timing} />
          <g>
            {moving && timing && <animateTransform attributeName="transform" type="translate" values={timing.jump} dur="0.9s" begin={timing.begin} repeatCount="indefinite" {...EASE2} />}
            <g transform="translate(60 136)">
              <g>
                {moving && timing && <animateTransform attributeName="transform" type="scale" values="1 1;0.985 1.025;1 1" dur={timing.breathDur} begin={timing.begin} repeatCount="indefinite" {...EASE2} />}
                <g transform="translate(-60 -136)">
                  <path d={over} fill="none" stroke="var(--lin-shade)" strokeWidth="5.5" />
                </g>
              </g>
            </g>
          </g>
        </>
      ) : (
        <Character kind={who} mood={mood} sprout="up" x={0} motion={moving} delay={delay} clip={`${id}s`} />
      )}
    </svg>
  );
}
