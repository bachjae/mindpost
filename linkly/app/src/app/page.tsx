import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { Lin } from "@/components/Lin";
import { StartButton } from "@/components/StartButton";

const STOPS = [
  { title: "Bring your notes", body: "Paste them, upload slides or a PDF, speak, snap a photo of handwriting, or import Quizlet and Anki.", color: "var(--line-red)" },
  { title: "Lin draws the map", body: "Lin finds how the ideas connect and explains it with a diagram and a walkthrough, one link at a time.", color: "var(--line-yellow)" },
  { title: "You explain it back", body: "Lin asks why each link holds. Stuck? A hint, then a picture, then the answer. Never a lecture.", color: "var(--line-green)" },
];

const FEATURES = [
  { title: "Visual lessons", body: "Cycles, cause and effect, trends across a table, balance equations. The pictures your lecture slides never had." },
  { title: "5, 15 or 25 minutes", body: "One Study button. Lin reviews what you're about to forget first, then teaches something new." },
  { title: "Built around your exam", body: "Set the date. Lin paces new material, saves reviews for the night before, and gives you a practice test." },
  { title: "Myth catcher", body: "Lin spots the pattern behind wrong answers and turns it into a myth card you have to bust." },
  { title: "Your metro map", body: "Every notebook is a line and every idea a station. Master it and it lights up; let it slip and it's flagged for review." },
  { title: "Grounded in your notes", body: "Answers quote your own notes. Anything from outside them is labeled, so you know what to double-check." },
];

const SUBJECTS = [
  { name: "Biology", color: "var(--line-green)" },
  { name: "Periodic trends", color: "var(--line-blue)" },
  { name: "Accounting", color: "var(--line-yellow)" },
  { name: "Economics", color: "var(--line-red)" },
  { name: "History", color: "var(--line-purple)" },
  { name: "Psychology", color: "var(--line-orange)" },
];

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="border-b-4 border-ink">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
          <Logo />
          <span className="sign">Beta</span>
          <Link href="/login" className="ml-auto flex h-10 items-center px-2 text-sm font-extrabold uppercase tracking-wide hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-5 pb-16 pt-10 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
          <div className="min-w-0">
            <p className="sign">For students whose lectures were all words</p>
            <h1 className="mt-3 text-[2.75rem] sm:text-[4.2rem]">
              Don&apos;t just reread your notes. <span className="text-primary">Connect them.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-text-2">
              Lin the owl turns your notes into a map of how ideas connect, explains it with pictures, then asks you <i>why</i> each link holds. You understand it instead of memorizing it.
            </p>
            <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
              <StartButton>Try it free, no signup</StartButton>
              <Link href="/login" className="btn-3d inline-flex h-14 items-center justify-center rounded-md border-[3px] border-ink bg-surface px-6 text-[17px] font-extrabold hover:bg-surface-2">
                I already have an account
              </Link>
              <span className="text-center font-mono text-xs font-bold uppercase text-text-2">Takes 1 minute · 18+ during beta</span>
            </div>
          </div>

          {/* Hero: a lesson as a route */}
          <div className="relative mx-auto w-full min-w-0 max-w-md" aria-hidden>
            <div className="rounded-md border-[3px] border-ink p-5">
              <div className="sign">Photosynthesis line</div>
              <div className="relative mt-5 grid grid-cols-3">
                <span className="absolute left-4 right-4 top-[11px] h-2 rounded-full bg-line-green" />
                {["Sunlight", "Chlorophyll", "Glucose"].map((s, i) => (
                  <div key={s} className={i === 0 ? "relative flex flex-col items-start gap-2" : i === 2 ? "relative flex flex-col items-end gap-2" : "relative flex flex-col items-center gap-2"}>
                    <span className="size-[30px] rounded-full border-[6px] border-ink bg-surface" />
                    <span className="text-sm font-extrabold">{s}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-start gap-3">
                <Lin size={40} mood="curious" className="shrink-0" />
                <p className="border-l-4 border-ink pl-3 text-[15px]">How does sunlight end up as sugar in the plant?</p>
              </div>
              <div className="mt-3 flex justify-end">
                <p className="max-w-[85%] rounded-md bg-primary px-4 py-2.5 text-[15px] font-semibold text-on-primary">
                  Chlorophyll captures the light, and the plant uses that energy to turn CO₂ into glucose!
                </p>
              </div>
              <div className="mt-3 flex items-start gap-3">
                <Lin size={40} mood="celebrate" className="shrink-0" />
                <p className="border-l-4 border-line-green bg-green-soft py-1.5 pl-3 pr-3 text-[15px]">
                  Yes! <b>+1 station</b> lit on your metro map.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y-4 border-ink py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-4xl">How it works</h2>
            <ol className="relative mt-10 grid gap-10 md:grid-cols-3 md:gap-6">
              <span aria-hidden className="absolute left-[15px] top-4 hidden h-2 w-[calc(100%-30px)] rounded-full bg-ink md:block" />
              {STOPS.map((s, i) => (
                <li key={s.title} className="relative flex gap-4 md:flex-col">
                  <span className="z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-[5px] border-ink font-mono text-sm font-bold text-ink" style={{ background: s.color }}>
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-2xl">{s.title}</h3>
                    <p className="mt-1 text-text-2">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-4xl">Made to make it stick</h2>
          <div className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="border-t-4 border-ink py-5">
                <h3 className="text-xl">{f.title}</h3>
                <p className="mt-1 text-text-2">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <p className="sign">Students use it for</p>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
              {SUBJECTS.map((s) => (
                <li key={s.name} className="flex items-center gap-2 font-extrabold">
                  <span aria-hidden className="h-2 w-8 rounded-full" style={{ background: s.color }} />
                  {s.name}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="flex flex-col gap-6 rounded-md bg-ink p-8 text-bg sm:flex-row sm:items-center">
            <Lock className="size-8 shrink-0 text-line-yellow" aria-hidden />
            <div className="flex-1">
              <h2 className="text-3xl">Your notes are yours</h2>
              <p className="mt-1 max-w-lg opacity-85">Private by default. Never sold. Export or delete everything anytime. No ads, no trackers.</p>
            </div>
            <Link href="/onboarding" className="flex h-14 items-center gap-2 rounded-md bg-line-yellow px-6 text-[17px] font-black text-[#111418]">
              Start connecting ideas <ArrowRight className="size-5" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t-4 border-ink py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 text-sm font-bold text-text-2">
          <span>Linkly beta · for learners 18+</span>
          <Link href="/privacy" className="ml-auto hover:text-text">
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
