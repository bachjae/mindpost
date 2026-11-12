import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { Ky, Lin, LinKy } from "@/components/Lin";
import { StartButton } from "@/components/StartButton";

const STOPS = [
  { title: "Bring your notes", body: "Paste them, upload slides or a PDF, record a lecture, snap a photo of handwriting, or import Quizlet and Anki.", color: "var(--line-blue)", bg: "bg-blue-soft" },
  { title: "Lin draws the map", body: "Lin finds how the ideas connect and explains it with a diagram and a walkthrough, one link at a time.", color: "var(--line-orange)", bg: "bg-orange-soft" },
  { title: "You explain it back", body: "Lin asks why each link holds and Ky cheers when you get it. Stuck? A hint, then a picture, then the answer.", color: "var(--line-green)", bg: "bg-green-soft" },
];

const FEATURES = [
  { title: "Visual lessons", body: "Cycles, cause and effect, trends across a table, balance equations. The pictures your lecture slides never had." },
  { title: "5, 15 or 25 minutes", body: "One Study button. Reviews of what you're about to forget come first, then something new." },
  { title: "Built around your exam", body: "Set the date. New material is paced, reviews land the night before, and you get a practice test." },
  { title: "Myth catcher", body: "Lin spots the pattern behind wrong answers and turns it into a myth card you have to bust." },
  { title: "Runs on your device", body: "Lin's AI can download once and then think right in your browser. Free, no account, and your notes stay with you." },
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
      <header className="border-b-2 border-border">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-5">
          <Logo />
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-black text-amber">Beta</span>
          <Link href="/login" className="ml-auto flex h-10 items-center rounded-full px-3 text-[0.9375rem] font-extrabold text-primary-text hover:bg-primary-soft">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 pb-16 pt-10 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
          <div className="min-w-0">
            <p className="sign">For students whose lectures were all words</p>
            <h1 className="mt-3 text-[2.6rem] leading-[1.05] sm:text-[4rem]">
              Don&apos;t just reread your notes. <span className="text-primary-text">Connect them.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg font-semibold text-text-2">
              Lin and Ky turn your notes into a map of how ideas connect, explain it with pictures, then ask you <i>why</i> each link holds. You understand it instead of memorizing it.
            </p>
            <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
              <StartButton>Try it free, no signup</StartButton>
              <Link
                href="/login"
                className="btn-3d inline-flex h-14 items-center justify-center rounded-2xl border-2 border-border bg-surface px-6 text-lg font-black hover:bg-surface-2"
              >
                I already have an account
              </Link>
              <span className="text-center text-sm font-bold text-text-2">Takes 1 minute · free · ages 13+</span>
            </div>
          </div>

          {/* Hero: a tiny lesson */}
          <div className="relative mx-auto w-full min-w-0 max-w-md" aria-hidden>
            <div className="rounded-3xl border-2 border-border bg-surface p-5 shadow-[0_6px_0_var(--border)]">
              <div className="flex justify-center">
                <LinKy size={120} mood="happy" />
              </div>
              <div className="relative mt-4 grid grid-cols-3">
                <span className="absolute left-4 right-4 top-[0.6875rem] h-2 rounded-full bg-line-green" />
                {["Sunlight", "Chlorophyll", "Glucose"].map((s, i) => (
                  <div key={s} className={i === 0 ? "relative flex flex-col items-start gap-2" : i === 2 ? "relative flex flex-col items-end gap-2" : "relative flex flex-col items-center gap-2"}>
                    <span className={i < 2 ? "size-[1.875rem] rounded-full border-[0.3125rem] border-surface bg-line-green ring-2 ring-line-green" : "size-[1.875rem] rounded-full border-[0.3125rem] border-line-green bg-surface"} />
                    <span className="text-sm font-extrabold">{s}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-end gap-2">
                <Lin size={44} mood="thinking" />
                <p className="rounded-3xl rounded-bl-lg bg-surface-2 px-4 py-2.5 text-[0.9375rem] font-semibold">How does sunlight end up as sugar in the plant?</p>
              </div>
              <div className="mt-3 flex justify-end">
                <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-primary px-4 py-2.5 text-[0.9375rem] font-bold text-on-primary">
                  Chlorophyll captures the light, and the plant uses that energy to turn CO₂ into glucose!
                </p>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Ky size={44} mood="celebrate" />
                <p className="rounded-3xl rounded-bl-lg bg-green-soft px-4 py-2.5 text-[0.9375rem] font-semibold">
                  Yes! <b className="font-black">+1 idea</b> learned. I&apos;ll bring it back before you forget it.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-surface-2 py-16">
          <div className="mx-auto max-w-7xl px-5">
            <h2 className="text-4xl">How it works</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STOPS.map((s, i) => (
                <li key={s.title} className="flex gap-4 rounded-3xl bg-surface p-5 md:flex-col">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-lg font-black text-white" style={{ background: s.color }}>
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-2xl">{s.title}</h3>
                    <p className="mt-1 font-semibold text-text-2">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16">
          <h2 className="text-4xl">Made to make it stick</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-3xl border-2 border-border p-5">
                <h3 className="text-xl">{f.title}</h3>
                <p className="mt-1 font-semibold text-text-2">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-10">
            <p className="sign">Students use it for</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SUBJECTS.map((s) => (
                <li key={s.name} className="flex items-center gap-2 rounded-full border-2 border-border px-3 py-1.5 font-extrabold">
                  <span aria-hidden className="size-3 rounded-full" style={{ background: s.color }} />
                  {s.name}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-20">
          <div className="flex flex-col gap-6 rounded-3xl bg-primary-soft p-8 sm:flex-row sm:items-center">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-surface">
              <Lock className="size-7 text-primary-text" strokeWidth={2.5} aria-hidden />
            </span>
            <div className="flex-1">
              <h2 className="text-3xl">Your notes are yours</h2>
              <p className="mt-1 max-w-lg font-semibold text-text-2">Private by default. Never sold. Export or delete everything anytime. No ads, no trackers.</p>
            </div>
            <Link
              href="/onboarding"
              className="btn-3d flex h-14 items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-lg font-black text-on-primary [--lip:var(--primary-lip)] hover:bg-primary-hover"
            >
              Start connecting ideas <ArrowRight className="size-5" strokeWidth={3} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-border py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-5 text-sm font-bold text-text-2">
          <span>Linkly beta · for learners 13+</span>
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
