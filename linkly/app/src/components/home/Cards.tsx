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

/** A wide, shallow arc: a solid line for what's done, fine ticks for what's left. `compact` draws fewer, bolder ticks for small sizes. */
export function ProgressArc({ value, label, compact = false }: { value: number; label: string; compact?: boolean }) {
  const v = Math.min(1, Math.max(0, value));
  const end = -SPAN + v * SPAN * 2;
  const [x0, y0] = at(-SPAN, R);
  const [x1, y1] = at(end, R);
  const ticks = compact ? TICKS / 2 : TICKS;
  return (
    <svg viewBox={`0 0 ${W} 160`} className="block w-full overflow-visible" role="img" aria-label={label}>
      {Array.from({ length: ticks + 1 }, (_, i) => -SPAN + (i / ticks) * SPAN * 2)
        .filter((d) => d > end + (compact ? 1.8 : 0.8) || v === 0)
        .map((d) => {
          const [ax, ay] = at(d, R - (compact ? 6 : 4));
          const [bx, by] = at(d, R + (compact ? 6 : 4));
          return <line key={d.toFixed(2)} x1={ax} y1={ay} x2={bx} y2={by} stroke="var(--text-2)" strokeOpacity={0.55} strokeWidth={compact ? 2.75 : 1.75} />;
        })}
      {v > 0 && <path className="arc-draw" pathLength={1} d={`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`} fill="none" stroke="var(--orange)" strokeWidth={compact ? 10 : 7} strokeLinecap="round" />}
      <path
        className="arc-tip"
        d="M-6 -21H6L0 -10Z"
        fill="var(--orange)"
        stroke="var(--orange)"
        strokeWidth={2}
        strokeLinejoin="round"
        transform={`translate(${x1} ${y1}) rotate(${end.toFixed(2)})${compact ? " scale(1.6)" : ""}`}
      />
    </svg>
  );
}

type Progress = { value: number; figure: string; unit?: string; note: string; children?: React.ReactNode; className?: string };

/** The day so far: the arc, one big figure, the way in, and something to look at. `compact` is a row that fills the height it is given. */
export function ProgressCard({ value, figure, unit, note, children, className, compact = false }: Progress & { compact?: boolean }) {
  const arc = <ProgressArc value={value} label={`${Math.round(value * 100)}% of today done`} compact={compact} />;

  if (compact)
    return (
      <div className={cn("relative isolate h-full", className)}>
        <span aria-hidden className="disc -top-3.5 right-5 size-32 bg-[var(--pop-4)] sm:-top-5 sm:right-10 sm:size-60" />
        <span aria-hidden className="disc bottom-2 left-[30%] size-28 bg-[var(--pop-2)] sm:bottom-3 sm:size-48" />
        <div className="frost relative grid h-full grid-cols-[1.3fr_1fr] items-center overflow-hidden rounded-[1.75rem] sm:grid-cols-[1.1fr_1fr]">
          {/* A label to anchor the card, the way a widget says what it is before what it shows. */}
          <p className="ui absolute left-7 top-5.5 hidden text-[0.8125rem] text-text-2 sm:block" suppressHydrationWarning>
            <span className="font-medium text-text">Today</span>
            <span aria-hidden> · </span>
            {new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
          </p>
          <div className="min-w-0 py-4.5 pl-4 text-center sm:py-5 sm:pl-7">
            <div className="mx-auto max-w-[20rem]">{arc}</div>
            <div className={cn("relative", figure.length > 4 ? "-mt-[2%]" : "-mt-[12%]")}>
              <h2 className={cn("serif leading-none", figure.length > 4 ? "text-[1.75rem] sm:text-[2.75rem]" : "text-[2.75rem] sm:text-[3.75rem]")}>
                {figure}
                {unit && <span className="block text-[1.0625rem] leading-tight tracking-[-0.01em] sm:text-[1.375rem]"> {unit}</span>}
              </h2>
              <p className="mt-1 text-balance text-[0.8125rem] text-text-2 sm:text-[0.9375rem]">{note}</p>
              {children}
            </div>
          </div>
          <Art3D name="hero" eager className="relative mx-auto h-auto w-[86%] max-w-[22rem] self-center" />
        </div>
      </div>
    );

  return (
    <div className={cn("relative isolate", className)}>
      <span aria-hidden className="disc -right-5 -top-7 size-48 bg-[var(--pop-4)] sm:-right-9 sm:-top-10 sm:size-80" />
      <span aria-hidden className="disc bottom-2 left-2 size-40 bg-[var(--pop-2)] sm:bottom-4 sm:left-[38%] sm:size-56" />
      <div className="frost relative grid items-end overflow-hidden rounded-[2rem] text-center sm:grid-cols-[1.12fr_1fr]">
        <div className="min-w-0 self-center px-5 pb-4 pt-8 sm:py-9 sm:pl-9 sm:pr-0">
          {arc}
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

/** A notebook: its subject on the cover, then what's in it and what's waiting. `compact` lies on its side; `roomy` gives that more height. */
export function NotebookCard({
  art,
  hue,
  title,
  sub,
  ready,
  className,
  compact = false,
  roomy = false,
}: {
  art: Art3DName;
  hue: number;
  title: string;
  sub: string;
  ready: string;
  className?: string;
  compact?: boolean;
  roomy?: boolean;
}) {
  if (compact)
    return (
      <div
        data-hue={hue}
        className={cn(
          "lens flex h-full items-center gap-3 rounded-[1.5rem] py-2.5 pl-3 pr-4 text-left [--d:10rem]! [--x:3rem]! [--y:50%]! sm:gap-3.5",
          roomy && "sm:min-h-32 sm:gap-5 sm:pl-6 sm:[--d:14rem]! sm:[--x:5.5rem]!",
          className,
        )}
      >
        <Art3D name={art} eager className={cn("relative size-18 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105", roomy && "sm:size-22")} />
        <span className="relative min-w-0 flex-1">
          <span className={cn("serif line-clamp-2 [overflow-wrap:anywhere] text-[1.1875rem] leading-[1.15] tracking-[-0.02em]", roomy && "sm:text-[1.5rem]")}>{title}</span>
          <span className={cn("mt-0.5 line-clamp-1 text-[0.8125rem] text-text-2", roomy && "sm:text-[0.875rem]")}>{sub}</span>
          <span className={cn("mt-1 block", roomy && "sm:mt-2.5")}>
            {/^\d/.test(ready) ? (
              <span className="inline-flex rounded-full bg-[var(--badge)] px-2.5 py-0.5 text-[0.8125rem] font-medium tabular-nums text-[var(--badge-text)]">{ready}</span>
            ) : (
              <span className="text-[0.8125rem] text-text-2">{ready}</span>
            )}
          </span>
        </span>
      </div>
    );

  return (
    <div data-hue={hue} className={cn("lens flex h-full flex-col rounded-[1.5rem] p-2 text-left [--x:50%]! [--y:28%]!", className)}>
      <span className="relative flex h-28 items-end justify-center overflow-hidden rounded-[1.125rem] sm:h-40">
        <Art3D name={art} className="relative h-full w-auto transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105" />
      </span>
      <span className="flex flex-1 flex-col px-3 pb-3 pt-3.5">
        <span className="serif block [overflow-wrap:anywhere] text-[1.1875rem] leading-snug tracking-[-0.02em] sm:text-[1.375rem]">{title}</span>
        <span className="mt-0.5 block text-[0.875rem] text-text-2">{sub}</span>
        <span className="mt-auto pt-3">
          <span
            className={cn(
              "inline-flex rounded-full px-2.5 py-1 text-[0.8125rem] font-medium tabular-nums",
              /^\d/.test(ready) ? "bg-[var(--badge)] text-[var(--badge-text)]" : "bg-surface-2 text-text-2",
            )}
          >
            {ready}
          </span>
        </span>
      </span>
    </div>
  );
}

/** A pale tile with one thing on it. `compact` is just the object and its name: an icon button on phones, a small tile above that. */
export function ArtTile({ art, hue, title, sub, compact = false }: { art: Art3DName; hue: number; title: string; sub?: string; compact?: boolean }) {
  if (compact)
    return (
      <span
        data-hue={hue}
        className="lens flex h-full flex-col items-center justify-center gap-1 rounded-[1.25rem] px-1 py-2.5 [--d:7rem]! [--x:50%]! [--y:30%]! sm:items-stretch sm:justify-between sm:rounded-[1.5rem] sm:p-4 sm:[--d:12rem]! sm:[--x:100%]! sm:[--y:100%]!"
      >
        <Art3D
          name={art}
          eager
          className="relative size-11 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:absolute sm:-bottom-1.5 sm:-right-1.5 sm:size-auto sm:h-[68%]"
        />
        <span className="relative line-clamp-2 [overflow-wrap:anywhere] text-[0.8125rem] font-medium tracking-[-0.01em] sm:text-[0.9375rem] sm:font-semibold">{title}</span>
      </span>
    );

  return (
    <span data-hue={hue} className="lens flex h-44 flex-col rounded-[1.5rem] p-4 sm:p-5">
      <span className="relative line-clamp-3 [overflow-wrap:anywhere] text-[1rem] font-semibold tracking-[-0.01em]">{title}</span>
      {sub && <span className="relative mt-0.5 text-[0.8125rem] leading-snug text-text-2">{sub}</span>}
      <Art3D name={art} className="absolute -bottom-2 -right-2 size-28 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:size-30" />
    </span>
  );
}
