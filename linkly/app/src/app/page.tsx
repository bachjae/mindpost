import Link from "next/link";
import { Spline, MessageCircleQuestion, Sparkles, ShieldAlert, Zap, BookOpenText, Upload, Lock } from "lucide-react";
import { Lin } from "@/components/Lin";
import { StartButton } from "@/components/StartButton";
import { DoodleArrow, DoodleStar, Note, Squiggle, Tape } from "@/components/Doodles";

const STEPS = [
  { icon: Upload, title: "Bring your notes", body: "Paste, upload PDFs or slides, speak, snap handwritten pages, or import Quizlet and Anki.", tape: "teal" as const },
  { icon: Spline, title: "Connect the ideas", body: "Lin pulls out the key concepts. You draw the links between them: causes, is part of, leads to…", tape: "gold" as const },
  { icon: MessageCircleQuestion, title: "Explain why", body: "Lin asks why each link holds, with hints when you're stuck, until it really clicks.", tape: "coral" as const },
];

const FEATURES = [
  { icon: ShieldAlert, title: "Myth catcher", body: "Lin spots the pattern behind wrong answers and turns it into a myth card you have to bust.", bg: "#fde2dc", rot: "-rotate-2" },
  { icon: Sparkles, title: "Your constellation sky", body: "Every concept is a star. Master it and it shines; ignore it and it fades.", bg: "#dcefe9", rot: "rotate-1" },
  { icon: Zap, title: "5-minute rescue", body: "Short on time? Rescue only the fading links. Deep sessions when you have 25 minutes.", bg: "#fff0b3", rot: "rotate-2" },
  { icon: BookOpenText, title: "Earned summaries", body: "Write what you remember first. Then unlock Lin's summary and see what you missed.", bg: "#e5e3f7", rot: "-rotate-1" },
];

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5">
        <Lin size={36} />
        <span className="relative font-display text-2xl font-bold">
          Linkly
          <Squiggle className="absolute -bottom-1 left-0 h-2 w-full" />
        </span>
        <span className="ml-2 -rotate-3 rounded-md border-2 border-ink bg-gold px-1.5 font-hand text-lg font-bold leading-6 text-navy">beta</span>
        <nav className="ml-auto flex items-center gap-2">
          <Link href="/login" className="h-10 rounded-xl px-4 text-sm font-extrabold leading-10 text-text-2 hover:bg-surface-2 hover:text-text">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-5 pb-20 pt-8 md:grid-cols-[1.05fr_0.95fr] md:pt-14">
          <div className="min-w-0">
            <Note className="text-primary">for students who want it to actually click ✎</Note>
            <h1 className="mt-2 text-[2.6rem] sm:text-6xl">
              Don&apos;t just reread your notes.{" "}
              <span className="relative inline-block">
                <span className="marker">Connect them.</span>
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-text-2">
              Linkly turns your notes into concept maps that <b className="text-text">you</b> draw. Then Lin, your owl tutor, asks <i>why</i> each connection holds, so you understand it instead of memorizing it.
            </p>
            <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
              <StartButton>Try it free, no signup</StartButton>
              <Link
                href="/login"
                className="btn-ink inline-flex h-13 items-center justify-center rounded-xl bg-surface px-7 text-base font-extrabold text-primary"
              >
                I already have an account
              </Link>
              <span className="text-center font-hand text-xl text-text-2">takes 1 minute · 18+ during beta</span>
            </div>
          </div>

          <div className="relative mx-auto w-full min-w-0 max-w-md" aria-hidden>
            <Note className="absolute -top-9 right-2 rotate-3 text-primary">you draw this link!</Note>
            <DoodleArrow className="absolute -top-4 right-24 rotate-[100deg] text-primary" />
            <div className="sheet relative rotate-1 p-6">
              <Tape tone="gold" className="!left-10 !w-20 -rotate-6" />
              <Tape tone="teal" className="!left-auto !right-0 !w-20 rotate-6" />
              <div className="flex items-center justify-between gap-2">
                <span className="-rotate-2 rounded-[10px] border-2 border-ink bg-surface px-3 py-2 font-display text-lg font-bold shadow-[3px_3px_0_var(--ink)]">
                  Sunlight
                </span>
                <svg viewBox="0 0 120 30" className="h-8 flex-1" fill="none">
                  <path d="M2 18 C 30 4, 80 30, 112 14" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" style={{ filter: "url(#sketchy)" }} />
                  <path d="M102 8 L114 14 L104 22" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="rotate-2 rounded-[10px] border-2 border-ink bg-surface px-3 py-2 font-display text-lg font-bold shadow-[3px_3px_0_var(--ink)]">
                  Glucose
                </span>
              </div>
              <div className="-mt-1 text-center font-hand text-xl font-bold">powers</div>
              <div className="mt-4 flex items-end gap-2">
                <Lin size={38} mood="curious" />
                <div className="rounded-xl rounded-bl-sm border-2 border-ink bg-surface px-4 py-2.5 text-[15px] shadow-[2px_2px_0_var(--ink)]">How does sunlight end up as sugar in the plant?</div>
              </div>
              <div className="mt-3 flex justify-end">
                <div className="rotate-1 rounded-md border-2 border-ink bg-[#fff0b3] px-4 py-2.5 text-[15px] font-semibold text-navy shadow-[2px_2px_0_var(--ink)]">
                  Chlorophyll captures the light energy, and the plant uses it to turn CO₂ into glucose!
                </div>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Lin size={38} mood="celebrate" />
                <div className="rounded-xl rounded-bl-sm border-2 border-ink bg-green-soft px-4 py-2.5 text-[15px] shadow-[2px_2px_0_var(--ink)]">
                  Yes! <b>+1 star</b> lit in your sky.
                </div>
                <DoodleStar className="size-8 rotate-12" />
              </div>
            </div>
          </div>
        </section>

        <section className="border-y-2 border-dashed border-ink-soft/25 bg-surface-2/60 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-4xl">
              How it <span className="marker marker-teal">works</span>
            </h2>
            <ol className="mt-14 grid gap-10 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className={`sheet relative p-6 pt-8 ${i === 1 ? "md:-rotate-1 md:translate-y-3" : i === 2 ? "md:rotate-1" : "md:rotate-[-0.5deg]"}`}>
                  <Tape tone={s.tape} />
                  <div className="flex items-center gap-3">
                    <span className="font-hand text-5xl font-bold leading-none text-primary">{i + 1}.</span>
                    <s.icon className="size-7 text-text-2" aria-hidden />
                  </div>
                  <h3 className="mt-3 text-2xl">{s.title}</h3>
                  <p className="mt-1 text-text-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-center text-4xl">
            Made to make it <span className="marker">stick</span>
          </h2>
          <div className="mt-14 grid gap-8 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className={`relative flex gap-4 rounded-md border-2 border-ink p-6 text-navy shadow-[4px_5px_0_rgba(27,42,73,0.25)] ${f.rot}`} style={{ background: f.bg }}>
                <f.icon className="size-8 shrink-0" aria-hidden />
                <div>
                  <h3 className="text-2xl">{f.title}</h3>
                  <p className="mt-1 text-navy/80">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 text-center">
          <div className="sheet relative mx-auto max-w-xl -rotate-1 p-8">
            <Tape tone="teal" />
            <Lock className="mx-auto size-8 text-primary" aria-hidden />
            <h2 className="mt-3 text-3xl">Your notes are yours</h2>
            <p className="mx-auto mt-2 max-w-md text-text-2">Private by default. Never sold. Export or delete everything anytime. No ads, no trackers.</p>
          </div>
          <div className="mt-12 flex flex-col items-center gap-3">
            <StartButton>Start connecting ideas</StartButton>
            <Lin size={64} mood="happy" className="animate-bob" />
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-dashed border-ink-soft/25 py-8 text-center text-sm text-text-2">
        <p className="font-hand text-xl">Linkly beta · for learners 18+</p>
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
