import Link from "next/link";
import { ArrowRight, BookOpen, CalendarClock, Lock, MessageCircleQuestion, Presentation, ShieldAlert, Sparkles, Timer, Upload } from "lucide-react";
import { Lin } from "@/components/Lin";
import { StartButton } from "@/components/StartButton";

const STEPS = [
  { icon: Upload, title: "Bring your notes", body: "Paste them, upload slides or a PDF, speak, snap a photo of handwriting, or import Quizlet and Anki." },
  { icon: Presentation, title: "Lin shows you the picture", body: "Lin finds how the ideas connect and explains it with a diagram and a walkthrough, one link at a time." },
  { icon: MessageCircleQuestion, title: "You explain it back", body: "Lin asks why each link holds. Stuck? You get a hint, then a picture, then the answer. Never a lecture." },
];

const FEATURES = [
  { icon: Presentation, title: "Visual lessons", body: "Cycles, cause and effect, trends across a table, balance equations. Pictures your lecture slides never had." },
  { icon: Timer, title: "5, 15 or 25 minutes", body: "One Study button. Lin reviews what you're about to forget first, then teaches something new." },
  { icon: CalendarClock, title: "Built around your exam", body: "Set the date. Lin paces new material, saves reviews for the night before, and gives you a practice test." },
  { icon: ShieldAlert, title: "Myth catcher", body: "Lin spots the pattern behind wrong answers and turns it into a myth card you have to bust." },
  { icon: Sparkles, title: "Your constellation sky", body: "Every idea is a star. Learn it and it shines; let it slip and it fades until you review it." },
  { icon: BookOpen, title: "Grounded in your notes", body: "Answers quote your own notes. Anything from outside them is labeled, so you know what to double-check." },
];

const SUBJECTS = ["Biology", "Periodic trends", "Accounting", "Economics", "History", "Psychology"];

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5">
        <Lin size={36} />
        <span className="text-[22px] font-black tracking-tight">Linkly</span>
        <span className="ml-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-black uppercase tracking-wider text-gold-deep">Beta</span>
        <nav className="ml-auto flex items-center gap-2">
          <Link href="/login" className="flex h-10 items-center rounded-2xl px-4 text-sm font-extrabold text-text-2 hover:bg-surface-2 hover:text-text">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-5 pb-20 pt-8 md:grid-cols-[1.05fr_0.95fr] md:pt-16">
          <div className="min-w-0">
            <p className="text-sm font-black uppercase tracking-wider text-primary">For students whose lectures were all words</p>
            <h1 className="mt-3 text-[2.6rem] leading-[1.05] sm:text-6xl">
              Don&apos;t just reread your notes. <span className="text-primary">Connect them.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-text-2">
              Lin the owl turns your notes into a map of how ideas connect, explains it with pictures, then asks you <i>why</i> each link holds. You understand it instead of memorizing it.
            </p>
            <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
              <StartButton>Try it free, no signup</StartButton>
              <Link
                href="/login"
                className="btn-3d inline-flex h-14 items-center justify-center rounded-2xl border-2 border-border-strong bg-surface px-7 text-base font-extrabold text-primary hover:bg-surface-2"
              >
                I already have an account
              </Link>
              <span className="text-center text-sm font-semibold text-text-2">Takes 1 minute · 18+ during beta</span>
            </div>
          </div>

          {/* Hero: what a lesson looks like */}
          <div className="relative mx-auto w-full min-w-0 max-w-md" aria-hidden>
            <div className="sheet p-5">
              <div className="text-xs font-black uppercase tracking-wider text-primary">Cause and effect</div>
              <div className="mt-3 flex items-center gap-2">
                <span className="diagram-d2 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold">Sunlight</span>
                <span className="flex flex-1 flex-col items-center text-[11px] font-bold text-text-2">
                  powers
                  <ArrowRight className="size-5 text-[var(--diagram-line)]" />
                </span>
                <span className="diagram-d1 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold">Chlorophyll</span>
                <span className="flex flex-1 flex-col items-center text-[11px] font-bold text-text-2">
                  makes
                  <ArrowRight className="size-5 text-[var(--diagram-line)]" />
                </span>
                <span className="diagram-d5 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold">Glucose</span>
              </div>
              <div className="mt-5 flex items-end gap-2">
                <Lin size={36} mood="curious" />
                <div className="rounded-3xl rounded-bl-md border border-border bg-surface px-4 py-2.5 text-[15px]">How does sunlight end up as sugar in the plant?</div>
              </div>
              <div className="mt-3 flex justify-end">
                <div className="rounded-3xl rounded-br-md bg-primary px-4 py-2.5 text-[15px] font-semibold text-on-primary">
                  Chlorophyll captures the light, and the plant uses that energy to turn CO₂ into glucose!
                </div>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Lin size={36} mood="celebrate" />
                <div className="rounded-3xl rounded-bl-md bg-green-soft px-4 py-2.5 text-[15px]">
                  Yes! <b>+1 star</b> lit in your sky.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-surface py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-4xl">How it works</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[var(--radius-card)] bg-bg p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-lg font-black text-on-primary">{i + 1}</span>
                    <s.icon className="size-6 text-text-2" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-xl">{s.title}</h3>
                  <p className="mt-1 text-text-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-center text-4xl">Made to make it stick</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="sheet p-6">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <f.icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-4 text-xl">{f.title}</h3>
                <p className="mt-1 text-text-2">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <p className="font-extrabold text-text-2">Students use it for</p>
            <ul className="mt-3 flex flex-wrap justify-center gap-2">
              {SUBJECTS.map((s) => (
                <li key={s} className="rounded-full bg-surface-2 px-4 py-2 text-sm font-bold">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 text-center">
          <div className="sheet mx-auto max-w-xl p-8">
            <Lock className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-3xl">Your notes are yours</h2>
            <p className="mx-auto mt-2 max-w-md text-text-2">Private by default. Never sold. Export or delete everything anytime. No ads, no trackers.</p>
          </div>
          <div className="mt-12 flex flex-col items-center gap-4">
            <StartButton>Start connecting ideas</StartButton>
            <Lin size={64} mood="happy" className="animate-bob" />
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-sm text-text-2">
        <p className="font-bold">Linkly beta · for learners 18+</p>
        <p className="mt-2 flex justify-center gap-4 font-bold">
          <Link href="/privacy" className="hover:text-text">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-text">
            Terms
          </Link>
        </p>
      </footer>
    </div>
  );
}
