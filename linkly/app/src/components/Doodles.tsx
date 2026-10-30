// Hand-drawn doodles for the sketchbook look. Decorative only (aria-hidden).
import { cn } from "@/lib/util";

/** Global SVG filters: a subtle wobble that makes lines look hand-drawn. */
export function SketchDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false">
      <defs>
        <filter id="sketchy" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

/** Wavy marker underline, sized to its container. */
export function Squiggle({ className, color = "var(--gold)" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 200 12" preserveAspectRatio="none" className={cn("block h-3 w-full", className)} aria-hidden>
      <path d="M2 7 C 20 2, 35 11, 55 6 S 90 2, 110 7 S 150 11, 170 5 S 192 6, 198 4" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Curvy hand-drawn arrow pointing right/down (rotate with className). */
export function DoodleArrow({ className, color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 120 70" className={cn("h-12 w-20", className)} aria-hidden fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 14 C 30 4, 64 6, 82 30 C 92 44, 96 52, 100 60" />
      <path d="M86 52 L 100 62 L 108 46" />
    </svg>
  );
}

export function DoodleStar({ className, color = "var(--gold)" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-6", className)} aria-hidden>
      <path
        d="M20 3 L24 15 L37 15.5 L26.5 23 L30.5 36 L20 28.5 L9.5 36 L13.5 23 L3 15.5 L16 15 Z"
        fill={color}
        stroke="var(--ink)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoodleLoop({ className, color = "currentColor" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 120 40" className={cn("h-8 w-24", className)} aria-hidden fill="none" stroke={color} strokeWidth="3" strokeLinecap="round">
      <path d="M4 30 C 20 30, 26 8, 40 10 C 54 12, 40 34, 56 30 C 70 26, 70 8, 84 10 C 98 12, 96 28, 116 26" />
    </svg>
  );
}

/** A strip of washi tape. Place inside a relative parent. */
export function Tape({ className, tone = "teal" }: { className?: string; tone?: "teal" | "gold" | "coral" }) {
  const colors = { teal: "var(--tape-teal)", gold: "var(--tape-gold)", coral: "var(--tape-coral)" };
  return <span aria-hidden className={cn("tape", className)} style={{ background: colors[tone] }} />;
}

/** Handwritten margin note (Caveat). */
export function Note({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-hand text-xl leading-tight text-text-2", className)}>{children}</span>;
}
