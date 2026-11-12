import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { DiagramView } from "@/components/learn/DiagramView";
import { ButtonLink } from "@/components/ui";
import type { Diagram } from "@/lib/types";

const blank = { parent: "", side: "both" as const, when: "", value: "", row: 0, col: 0 };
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
};

const PARTS = [
  { n: "1", title: "Diagrams, not walls of text", body: "Each topic in your notes is drawn the way it actually works: steps, cycles, cause and effect, parts and types, comparisons, timelines, trends, balances." },
  { n: "2", title: "Review that respects your time", body: "Short questions answered from memory. What you know comes back later, what you miss comes back sooner. A few minutes a day." },
  { n: "3", title: "Explain it back", body: "Teach a topic from memory, typed or spoken. You get back a precise list of what you left out and what you got wrong." },
  { n: "4", title: "Practice exams", body: "A timed paper written from your notes, marked at the end, with the topics that cost you marks." },
  { n: "5", title: "Talk to your notes", body: "Ask questions out loud and hear the answer. Speech is transcribed on your own device with Whisper; nothing you say is uploaded." },
];

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-border">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-5 sm:px-8">
          <Logo />
          <span className="label">Beta</span>
          <Link href="/login" className="ui ml-auto text-[0.875rem] text-text-2 hover:text-text">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="grid items-center gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div className="space-y-6">
            <h1 className="text-5xl leading-[1.05] sm:text-6xl">Study from your own notes.</h1>
            <p className="max-w-md text-xl leading-relaxed text-text-2">Linkly draws your notes as diagrams, quizzes you until they stick, and lets you talk them through out loud.</p>
            <div className="flex flex-wrap items-center gap-5">
              <ButtonLink href="/home" size="lg">
                Start with your notes
              </ButtonLink>
              <span className="ui text-[0.8125rem] text-text-2">Free during the beta. No account needed.</span>
            </div>
          </div>
          <div className="sheet p-6">
            <DiagramView diagram={SAMPLE} />
          </div>
        </section>

        <section className="border-t border-ink py-12" aria-label="What it does">
          <ol className="divide-y divide-border">
            {PARTS.map((p) => (
              <li key={p.n} className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[2rem_16rem_1fr]">
                <span className="ui pt-1 text-[0.8125rem] tabular-nums text-muted">{p.n}</span>
                <h2 className="text-xl">{p.title}</h2>
                <p className="text-text-2">{p.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-ink py-12">
          <div className="prose-page space-y-4">
            <h2 className="text-3xl">Quiet on purpose.</h2>
            <p className="text-lg text-text-2">No mascots, streak pressure or confetti. Paper, ink and your material: a page you can read for an hour. Your notes are private, never sold, and never used to train AI.</p>
            <ButtonLink href="/home" variant="secondary">
              Open Linkly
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
