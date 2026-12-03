// The pieces home is made of, as plain pictures of their data: home fills them in, the landing page shows them.
import { Art3D, type Art3DName } from "@/components/Art3D";
import { cn } from "@/lib/util";

const W = 640;
const CX = W / 2;
const R = 400;
const CY = R + 22;
const SPAN = 46; // degrees each side of the top
const TICKS = 92;

// Rounded, so the server and the browser print the same path.
const at = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)].map((n) => n.toFixed(2)) as [string, string];
};

/** A wide, shallow arc: a solid line for what's done, fine ticks for what's left. */
export function ProgressArc({ value, label }: { value: number; label: string }) {
  const v = Math.min(1, Math.max(0, value));
  const end = -SPAN + v * SPAN * 2;
  const [x0, y0] = at(-SPAN, R);
  const [x1, y1] = at(end, R);
  return (
    <svg viewBox={`0 0 ${W} 160`} className="block w-full" role="img" aria-label={label}>
      {Array.from({ length: TICKS + 1 }, (_, i) => -SPAN + (i / TICKS) * SPAN * 2)
        .filter((d) => d > end + 0.8 || v === 0)
        .map((d) => {
          const [ax, ay] = at(d, R - 4);
          const [bx, by] = at(d, R + 4);
          return <line key={d.toFixed(2)} x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--text-2)" strokeOpacity={0.55} strokeWidth={1.75} />;
        })}
      {v > 0 && <path d={`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`} fill="none" stroke="var(--orange)" strokeWidth={7} strokeLinecap="round" />}
      <path d="M-6 -21H6L0 -10Z" fill="var(--orange)" stroke="var(--orange)" strokeWidth={2} strokeLinejoin="round" transform={`translate(${x1} ${y1}) rotate(${end.toFixed(2)})`} />
    </svg>
  );
}

/** The day so far: the arc, one big figure, the way in, and something to look at. */
export function ProgressCard({ value, figure, unit, note, children, className }: { value: number; figure: string; unit?: string; note: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative isolate", className)}>
      <span aria-hidden className="disc -right-5 -top-7 size-48 bg-[var(--pop-4)] sm:-right-9 sm:-top-10 sm:size-80" />
      <span aria-hidden className="disc bottom-2 left-2 size-40 bg-[var(--pop-2)] sm:bottom-4 sm:left-[38%] sm:size-56" />
    <div className="frost relative grid items-end overflow-hidden rounded-[2rem] text-center sm:grid-cols-[1.12fr_1fr]">
      <div className="min-w-0 self-center px-5 pb-4 pt-8 sm:py-9 sm:pl-9 sm:pr-0">
        <ProgressArc value={value} label={`${Math.round(value * 100)}% of today done`} />
        <div className="relative -mt-[13%]">
          <h2 className="serif text-[3.5rem] leading-none sm:text-[4.25rem]">
            {figure}
            {unit && <span className="mt-1 block text-[1.25rem] leading-tight tracking-[-0.01em] sm:text-[1.5rem]"> {unit}</span>}
          </h2>
          <p className="mt-2 text-[0.9375rem] text-text-2">{note}</p>
          {children}
        </div>
      </div>
      <Art3D name="hero" eager className="mx-auto h-48 w-auto sm:h-auto sm:w-full" />
    </div>
    </div>
  );
}

/** The main way in, on glass. */
export const onGlass = "mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-7 text-[0.9375rem] font-medium text-on-primary transition-colors hover:bg-primary-hover";

/** A notebook: its subject on the cover, then what's in it and what's waiting. */
export function NotebookCard({ art, hue, title, sub, ready, className }: { art: Art3DName; hue: number; title: string; sub: string; ready: string; className?: string }) {
  return (
    <div data-hue={hue} className={cn("lens flex h-full flex-col rounded-[1.5rem] p-2 text-left [--x:50%]! [--y:28%]!", className)}>
      <span className="relative flex h-28 items-end justify-center overflow-hidden rounded-[1.125rem] sm:h-40">
        <Art3D name={art} className="relative h-full w-auto transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105" />
      </span>
      <span className="flex flex-1 flex-col px-3 pb-3 pt-3.5">
        <span className="serif block text-[1.1875rem] leading-snug tracking-[-0.02em] sm:text-[1.375rem]">{title}</span>
        <span className="mt-0.5 block text-[0.875rem] text-text-2">{sub}</span>
        <span className="mt-auto pt-3">
          <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[0.75rem] font-medium tabular-nums", /^\d/.test(ready) ? "bg-[var(--badge)] text-[var(--badge-text)]" : "bg-surface-2 text-text-2")}>{ready}</span>
        </span>
      </span>
    </div>
  );
}

/** A pale tile with one thing on it. */
export function ArtTile({ art, hue, title, sub }: { art: Art3DName; hue: number; title: string; sub: string }) {
  return (
    <span data-hue={hue} className="lens flex h-44 flex-col rounded-[1.5rem] p-4 sm:p-5">
      <span className="relative text-[1rem] font-semibold tracking-[-0.01em]">{title}</span>
      <span className="relative mt-0.5 text-[0.8125rem] leading-snug text-text-2">{sub}</span>
      <Art3D name={art} className="absolute -bottom-2 -right-2 size-28 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:size-30" />
    </span>
  );
}
