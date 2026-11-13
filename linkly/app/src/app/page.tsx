import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { DiagramView } from "@/components/learn/DiagramView";
import { ArrowRight, Check, ClipboardCheck, Flame, Mic, PenLine, Repeat, Shapes } from "lucide-react";
import { ButtonLink, IconTile, Ring } from "@/components/ui";
import { cn } from "@/lib/util";
import type { Diagram } from "@/lib/types";

const blank = { icon: "", parent: "", side: "both" as const, when: "", value: "", row: 0, col: 0 };
const SAMPLE: Diagram = {
  kind: "cycle",
  title: "The water cycle",
  caption: "Drawn from four lines of lecture notes. Select a box to read what it means.",
  items: [
    { ...blank, label: "Evaporation", detail: "Heat from the sun turns surface water into vapour." },
    { ...blank, label: "Condensation", detail: "Rising vapour cools and forms droplets: clouds." },
    { ...blank, label: "Precipitation", detail: "Droplets merge until they are heavy enough to fall." },
    { ...blank, label: "Collection", detail: "Water gathers in rivers, lakes and oceans, and the cycle repeats." },
  ],
  edges: [],
  sides: { left: "", right: "" },
  relation: "",
  axes: { x: "", y: "" },
  trends: [],
  curves: [],
};

const PARTS = [
  { icon: Shapes, title: "Drawn, not listed", body: "Every topic becomes a diagram with pictures and reasons." },
  { icon: Repeat, title: "Review in minutes", body: "Short questions, spaced so they stick." },
  { icon: PenLine, title: "Explain it back", body: "Teach a topic. See exactly what you missed." },
  { icon: ClipboardCheck, title: "Practice exams", body: "Timed papers from your notes, marked for you." },
  { icon: Mic, title: "Talk to your notes", body: "Ask out loud, hear the answer. Speech stays on your device." },
];

const STEPS = [
  { n: 1, title: "Bring your notes", body: "Paste them, upload a PDF or slides, snap a photo, or just talk." },
  { n: 2, title: "See them drawn", body: "Linkly finds the ideas and draws how they connect." },
  { n: 3, title: "Practise a little, daily", body: "A few minutes of questions a day. Your streak and mastery grow as it sticks." },
];

/** A small, static preview of the daily goal, so the habit is visible before signing up. */
function GoalPreview() {
  const week = ["M", "T", "W", "T", "F", "S", "S"];
  return (
    <div className="sheet-ink dot-grid relative p-5" aria-hidden>
      <div className="flex items-center gap-4">
        <Ring value={0.7} size={84} stroke={8} track="color-mix(in srgb, var(--on-primary) 16%, transparent)">
          <span className="font-display text-2xl font-bold leading-none">7</span>
          <span className="ui text-[0.5625rem] font-bold uppercase tracking-[0.1em] opacity-60">of 10</span>
        </Ring>
        <div>
          <div className="ui text-[0.625rem] font-bold uppercase tracking-[0.1em] text-spot">Today&apos;s goal</div>
          <div className="font-display text-2xl leading-tight">3 cards to go</div>
          <div className="ui mt-1 flex items-center gap-1 text-[0.75rem] font-bold text-spot">
            <Flame className="size-3.5 fill-spot" strokeWidth={2.25} /> 12-day streak
          </div>
        </div>
      </div>
      <ol className="ui mt-4 flex gap-1.5 border-t border-on-primary/15 pt-3">
        {week.map((d, i) => (
          <li key={i} className="flex flex-1 flex-col items-center gap-1 text-[0.5625rem] font-bold opacity-80">
            <span className={cn("flex size-6 items-center justify-center rounded-full border-[1.5px]", i < 5 ? "border-spot bg-spot text-on-spot" : "border-dashed border-on-primary/60")} style={i < 5 ? { transform: `rotate(${(i % 3) * 7 - 7}deg)` } : undefined}>
              {i < 5 && <Check className="size-3" strokeWidth={3.5} />}
            </span>
            {d}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-5 sm:px-8">
          <Logo />
          <span className="stamp px-2 py-0.5 text-[0.5625rem]" style={{ transform: "rotate(-6deg)" }}>
            Beta
          </span>
          <Link href="/login" className="ui ml-auto text-[0.875rem] font-semibold text-text-2 hover:text-text">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
          <div className="min-w-0 space-y-6">
            <p className="hand -rotate-2 text-[1.625rem]">for people with an exam coming up</p>
            <h1 className="text-[2.75rem] leading-[1.02] sm:text-[4rem]">
              Study from your <span className="squiggle">own notes</span>.
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-text-2 sm:text-xl">Linkly draws your notes as diagrams, quizzes you until they stick, and lets you talk them through out loud.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <ButtonLink href="/home" size="lg" className="w-full sm:w-auto">
                Start with your notes <ArrowRight className="size-5" strokeWidth={2.25} aria-hidden />
              </ButtonLink>
              <span className="ui text-[0.8125rem] text-text-2">Free during the beta. No account needed.</span>
            </div>
            <div className="max-w-sm pt-2">
              <GoalPreview />
            </div>
          </div>
          <div className="relative min-w-0">
            <p className="hand absolute -top-7 right-2 z-10 rotate-3 text-[1.375rem]">tap a number ↓</p>
            <div className="sheet p-4 shadow-[var(--print-lg)] sm:p-6">
              <DiagramView diagram={SAMPLE} />
            </div>
          </div>
        </section>

        <section className="py-10" aria-labelledby="how-h">
          <h2 id="how-h" className="text-3xl sm:text-4xl">
            How it <span className="squiggle">works</span>
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((st) => (
              <li key={st.n} className="sheet relative p-5 pt-6">
                <span className="stamp absolute -top-4 left-4 flex size-10 items-center justify-center bg-bg font-display text-lg" style={{ transform: `rotate(${st.n % 2 ? -8 : 6}deg)` }}>
                  {st.n}
                </span>
                <h3 className="mt-2 font-display text-xl">{st.title}</h3>
                <p className="mt-1 text-[0.9375rem] leading-snug text-text-2">{st.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pb-14" aria-label="What it does">
          <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {PARTS.map((p) => (
              <li key={p.title} className="sheet flex items-start gap-3.5 p-4">
                <IconTile ink className="shadow-[2px_2px_0_0_var(--spot)]">
                  <p.icon strokeWidth={1.75} />
                </IconTile>
                <div>
                  <h3 className="font-display text-lg font-bold leading-snug">{p.title}</h3>
                  <p className="mt-0.5 text-[0.875rem] leading-snug text-text-2">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="sheet-ink mt-10 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl">Five minutes a day is enough.</h2>
              <p className="ui mt-1 text-[0.875rem] opacity-70">Private. Never sold. Never used to train AI.</p>
            </div>
            <ButtonLink href="/home" size="lg" className="w-full border-bg shadow-[3px_3px_0_0_var(--bg)] sm:w-auto">
              Start now <ArrowRight className="size-5" strokeWidth={2.25} aria-hidden />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="ui mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-6 text-[0.8125rem] text-text-2 sm:px-8">
          <span>Linkly · 18+ during the beta</span>
          <Link href="/privacy" className="hover:text-text">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text">
            Terms
          </Link>
        </div>
      </footer>
    </div>
  );
}
