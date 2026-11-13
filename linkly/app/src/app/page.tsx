import Link from "next/link";
import { Logo } from "@/components/AppShell";
import { DiagramView } from "@/components/learn/DiagramView";
import { ClipboardCheck, Mic, PenLine, Repeat, Shapes } from "lucide-react";
import { ButtonLink, IconTile } from "@/components/ui";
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
        <section className="grid items-center gap-8 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:py-24">
          <div className="space-y-6">
            <h1 className="text-[2.75rem] leading-[1.05] sm:text-6xl">Study from your own notes.</h1>
            <p className="max-w-md text-lg leading-relaxed text-text-2 sm:text-xl">Diagrams, quizzes and a tutor you can talk to. All from your notes.</p>
            <div className="flex flex-wrap items-center gap-5">
              <ButtonLink href="/home" size="lg" className="w-full sm:w-auto">
                Start with your notes
              </ButtonLink>
              <span className="ui text-[0.8125rem] text-text-2">Free during the beta. No account needed.</span>
            </div>
          </div>
          <div className="sheet p-4 sm:p-6">
            <DiagramView diagram={SAMPLE} />
          </div>
        </section>

        <section className="pb-10" aria-label="What it does">
          <ul className="grid gap-3 sm:grid-cols-2">
            {PARTS.map((p) => (
              <li key={p.title} className="sheet flex items-start gap-3.5 p-4">
                <IconTile ink>
                  <p.icon strokeWidth={1.75} />
                </IconTile>
                <div>
                  <h2 className="font-sans text-base font-bold leading-snug">{p.title}</h2>
                  <p className="mt-0.5 text-[0.875rem] leading-snug text-text-2">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="ui mt-6 text-center text-[0.8125rem] text-text-2">Private. Never sold. Never used to train AI.</p>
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
