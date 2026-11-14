import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { DiagramView } from "@/components/learn/DiagramView";
import { ArrowRight, CalendarDays, ClipboardCheck, Flame, Mic, PenLine, Repeat, Shapes } from "lucide-react";
import { ButtonLink, IconTile } from "@/components/ui";
import type { Diagram } from "@/lib/types";
import { AppStart } from "@/components/AppStart";
import { APP_BUILD } from "@/lib/api";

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

/** A small, static preview of Home's counters, so the habit is visible before signing up. */
function CountersPreview() {
  const items = [
    { icon: CalendarDays, label: "Due today", value: "08", unit: "cards" },
    { icon: Flame, label: "Streak", value: "12", unit: "days" },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3" aria-hidden>
      {items.map(({ icon: Icon, label, value, unit }) => (
        <li key={label} className="tile flex h-32 flex-col justify-between p-4">
          <span className="ui flex items-center gap-2 text-[0.875rem]">
            <span className="flex size-8 items-center justify-center rounded-full bg-surface">
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            {label}
          </span>
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-[2.5rem] leading-none tabular-nums">{value}</span>
            <span className="ui text-[0.875rem] text-text-2">{unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Landing() {
  if (APP_BUILD) return <AppStart />;
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header>
        <div className="mx-auto flex h-[4.5rem] max-w-5xl items-center gap-3 px-5 sm:px-8">
          <Logo />
          <span className="ui rounded-full bg-surface px-2.5 py-1 text-[0.75rem] text-text-2">Beta</span>
          <Link href="/login" className="ui ml-auto flex h-11 items-center rounded-full bg-surface px-5 text-[0.9375rem] font-medium hover:bg-surface-2">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
          <div className="min-w-0 space-y-6">
            <h1 className="text-[2.75rem] leading-[1.05] sm:text-[4rem]">
              <span className="text-muted">Study from</span> your own notes.
            </h1>
            <p className="max-w-md text-lg leading-relaxed text-text-2 sm:text-xl">Linkly draws your notes as diagrams, quizzes you until they stick, and lets you talk them through out loud.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <ButtonLink href="/home" size="lg" className="w-full sm:w-auto">
                Start with your notes <ArrowRight className="size-5" strokeWidth={2} aria-hidden />
              </ButtonLink>
              <span className="ui text-[0.875rem] text-text-2">Free during the beta. No account needed.</span>
            </div>
            <div className="max-w-sm pt-2">
              <CountersPreview />
            </div>
          </div>
          <div className="sheet min-w-0 p-4 sm:p-6">
            <DiagramView diagram={SAMPLE} />
          </div>
        </section>

        <section className="py-10" aria-labelledby="how-h">
          <h2 id="how-h" className="text-3xl sm:text-4xl">
            <span className="text-muted">How it</span> works
          </h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {STEPS.map((st) => (
              <li key={st.n} className="sheet p-5">
                <span className="flex size-10 items-center justify-center rounded-full bg-ink font-display text-lg text-on-primary">{st.n}</span>
                <h3 className="mt-4 text-xl">{st.title}</h3>
                <p className="mt-1 text-[0.9375rem] leading-snug text-text-2">{st.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pb-14" aria-label="What it does">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PARTS.map((p) => (
              <li key={p.title} className="sheet flex items-start gap-3.5 p-5">
                <IconTile>
                  <p.icon strokeWidth={1.75} />
                </IconTile>
                <div>
                  <h3 className="text-lg leading-snug">{p.title}</h3>
                  <p className="mt-0.5 text-[0.875rem] leading-snug text-text-2">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="sheet-ink mt-10 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="text-2xl sm:text-3xl">Five minutes a day is enough.</h2>
              <p className="ui mt-1 text-[0.875rem] opacity-70">Private. Never sold. Never used to train AI.</p>
            </div>
            <ButtonLink href="/home" size="lg" variant="paper" className="w-full sm:w-auto">
              Start now <ArrowRight className="size-5" strokeWidth={2} aria-hidden />
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer>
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
