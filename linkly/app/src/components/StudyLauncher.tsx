"use client";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useLinkly } from "@/lib/store/StoreProvider";
import { studyPlan } from "@/lib/srs";
import { sessionRoute } from "./session/SessionRunner";
import { RouteStrip } from "./RouteStrip";
import { LinKy } from "./Lin";
import { cn } from "@/lib/util";

const LENGTHS = [5, 15, 25] as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** The one Study button, drawn as today's route: reviews first, then myths, then new links. */
export function StudyLauncher({ className }: { className?: string }) {
  const router = useRouter();
  const { notebooks, profile, updateProfile } = useLinkly();
  const minutes = profile.sessionMinutes ?? 15;
  const plan = studyPlan(notebooks, profile, minutes);
  const nothing = plan.queue.length === 0;
  // Same seed as the session, so this preview is the trip you'll actually ride.
  const route = nothing ? null : sessionRoute({ kind: "study", minutes: minutes as 5 | 15 | 25 }, notebooks, profile.dailyNew, 0);
  const stops = route?.stops ?? [];
  const fadingStations = plan.due;

  const parts = [plan.due > 0 && `${plan.due} to review`, plan.freshAllowed > 0 && `${plan.freshAllowed} new ready`].filter(Boolean);
  const summary = parts.length ? parts.join(" · ") : plan.fresh > 0 ? "Today's new links are done. Nothing is fading." : "Nothing due. Every station is lit.";

  const headline =
    fadingStations > 0 ? `${fadingStations} ${fadingStations === 1 ? "station is" : "stations are"} fading.` : nothing && plan.fresh === 0 ? "Every station is lit." : "Ready when you are.";

  return (
    <section aria-labelledby="route-h" className={cn("grid gap-5 2xl:grid-cols-2 2xl:items-start 2xl:gap-x-10", className)}>
      <div className="flex items-end gap-2 sm:gap-4 2xl:col-start-1 2xl:row-start-1">
        <LinKy size={112} mood={nothing && plan.fresh === 0 ? "celebrate" : "happy"} moodKy={fadingStations > 0 ? "thinking" : undefined} />
        <div className="relative mb-8 min-w-0 flex-1 rounded-3xl border-2 border-border bg-surface px-4 py-3 sm:px-5">
          <span aria-hidden className="absolute -left-[0.5625rem] bottom-6 size-4 rotate-45 border-b-2 border-l-2 border-border bg-surface" />
          <p className="text-sm font-extrabold text-text-2">{greeting()}</p>
          <h1 id="route-h" className="text-[1.375rem] leading-7 sm:text-3xl sm:leading-9">
            {headline}
          </h1>
        </div>
      </div>

      {stops.length >= 2 && (
        <div className="flex max-w-3xl flex-col gap-3 rounded-3xl bg-surface-2 p-4 2xl:col-start-2 2xl:row-span-2 2xl:row-start-1 2xl:max-w-none 2xl:self-stretch 2xl:justify-center 2xl:p-6">
          <p className="flex flex-wrap items-baseline gap-x-2 text-base font-black">
            <span className="text-sm font-extrabold text-text-2">Today&apos;s route</span>
            <span>
              {stops[0].label} <span className="font-bold text-text-2">to</span> {stops[stops.length - 1].label}
            </span>
            <span className="whitespace-nowrap text-sm font-extrabold text-text-2">· {stops.length - 1} stops</span>
          </p>
          <RouteStrip stops={stops} maxStops={7} label="Today's route" />
        </div>
      )}

      <div className="flex max-w-3xl flex-col gap-3 2xl:col-start-1 2xl:row-start-2">
        <button
          type="button"
          onClick={() => router.push(nothing && plan.fresh > 0 ? `/session?min=${minutes}&more=1` : `/session?min=${minutes}`)}
          disabled={nothing && plan.fresh === 0}
          className="btn-3d flex h-[3.75rem] items-center justify-center gap-3 rounded-2xl bg-primary px-5 text-xl font-black text-on-primary [--lip:var(--primary-lip)] hover:bg-primary-hover disabled:opacity-45"
        >
          {nothing && plan.fresh > 0 ? "Learn more anyway" : "Start studying"}
          <ArrowRight className="size-6" strokeWidth={3} aria-hidden />
        </button>
        <div role="radiogroup" aria-label="Session length" className="flex justify-center gap-2">
          {LENGTHS.map((m) => {
            const active = minutes === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updateProfile((p) => ({ ...p, sessionMinutes: m }))}
                className={cn(
                  "h-10 rounded-full border-2 px-4 text-[0.9375rem] font-extrabold transition-colors",
                  active ? "border-primary bg-primary-soft text-primary-text" : "border-border bg-surface text-text-2 hover:border-border-strong",
                )}
              >
                {m} min
              </button>
            );
          })}
        </div>
        <p className="text-center text-[0.9375rem] font-bold text-text-2" aria-live="polite">
          {summary}
        </p>
      </div>
    </section>
  );
}
