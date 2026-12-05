"use client";
// Badges: earned ones stand in their own colour, the rest wait in grey with a line for how close they are.
import { Icon3D, type Icon3DName } from "@/components/Icon3D";
import { badges } from "@/lib/badges";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

const META: Record<string, { icon: Icon3DName; hue: number }> = {
  "first-notes": { icon: "books", hue: 0 },
  ten: { icon: "bolt", hue: 2 },
  hundred: { icon: "trophy", hue: 2 },
  "big-day": { icon: "spark", hue: 4 },
  sharp: { icon: "target", hue: 5 },
  "streak-3": { icon: "flame", hue: 4 },
  "streak-7": { icon: "calendar", hue: 0 },
  "streak-30": { icon: "clock", hue: 3 },
  "level-3": { icon: "medal", hue: 5 },
  "level-5": { icon: "crown", hue: 2 },
  collector: { icon: "cards", hue: 1 },
  known: { icon: "cap", hue: 3 },
};

export function Badges() {
  const { profile, notebooks } = useLinkly();
  const all = badges(profile, notebooks);

  return (
    <section aria-labelledby="badges-h" data-testid="badges" className="flex flex-1 flex-col">
      <h2 id="badges-h" className="serif text-[1.375rem] sm:text-[1.5rem]">
        {all.filter((b) => b.earned).length} of {all.length} earned
      </h2>
      <ul className="mt-3 grid flex-1 grid-cols-3 gap-2 sm:mt-4 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6 xl:max-h-[40rem] xl:grid-rows-2">
        {all.map((b) => {
          const { icon, hue } = META[b.id] ?? { icon: "medal", hue: 5 };
          const pct = Math.floor(b.progress * 100);
          return (
            <li
              key={b.id}
              data-earned={b.earned}
              data-hue={hue}
              className={cn(
                "lens flex flex-col items-center rounded-[1.25rem] px-1.5 pb-5 pt-3 text-center [--d:8rem]! [--x:50%]! [--y:28%]! sm:rounded-[1.5rem] sm:justify-center sm:px-3 sm:pb-6 sm:pt-4 sm:[--d:10rem]!",
                !b.earned && "quiet",
              )}
            >
              <Icon3D
                name={icon}
                weight={b.earned ? "fill" : "regular"}
                className={cn("art-tile relative size-12 sm:size-14 [&>svg]:size-[46%]", b.earned ? "bg-[var(--badge)] text-[var(--badge-text)]" : "bg-[var(--track)] text-muted")}
              />
              <p className="relative mt-1.5 text-[0.875rem] font-semibold leading-tight sm:mt-2.5 sm:text-[0.9375rem]">{b.name}</p>
              <p className="relative mt-1 text-balance text-[0.8125rem] leading-[1.25] text-text-2 sm:min-h-[3.75em]">{b.how}</p>
              {!b.earned && (
                <div
                  className="absolute inset-x-5 bottom-2 h-1 overflow-hidden rounded-full bg-[var(--track)] sm:inset-x-8 sm:bottom-3"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={b.name}
                >
                  <div className="h-full rounded-full bg-[var(--orange)]" style={{ width: `${pct}%` }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
