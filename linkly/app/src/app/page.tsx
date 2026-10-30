import Link from "next/link";
import { Spline, MessageCircleQuestion, Sparkles, ShieldAlert, Zap, BookOpenText, Upload, Lock } from "lucide-react";
import { Lin } from "@/components/Lin";
import { StartButton } from "@/components/StartButton";

const STEPS = [
  { icon: Upload, title: "Bring your notes", body: "Paste, upload PDFs or slides, speak, snap handwritten pages, or import Quizlet and Anki." },
  { icon: Spline, title: "Connect the ideas", body: "Lin pulls out the key concepts. You draw the links between them: causes, is part of, leads to…" },
  { icon: MessageCircleQuestion, title: "Explain why", body: "Lin asks why each link holds, with hints when you're stuck, until it really clicks." },
];

const FEATURES = [
  { icon: ShieldAlert, title: "Myth catcher", body: "Lin spots the pattern behind wrong answers and turns it into a myth card you have to bust." },
  { icon: Sparkles, title: "Your constellation sky", body: "Every concept is a star. Master it and it shines; ignore it and it fades." },
  { icon: Zap, title: "5-minute rescue", body: "Short on time? Rescue only the fading links. Deep sessions when you have 25 minutes." },
  { icon: BookOpenText, title: "Earned summaries", body: "Write what you remember first. Then unlock Lin's summary and see what you missed." },
];

export default function Landing() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5">
        <Lin size={34} />
        <span className="font-display text-xl font-bold">Linkly</span>
        <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">Beta</span>
        <nav className="ml-auto flex items-center gap-2">
          <Link href="/login" className="h-10 rounded-full px-4 text-sm font-bold leading-10 text-text-2 hover:bg-surface-2">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
          <div>
            <h1 className="text-4xl font-bold leading-[1.1] sm:text-5xl">
              Don&apos;t just reread your notes.
              <br />
              <span className="text-primary">Connect them.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-text-2">
              Linkly turns your notes into concept maps that <b className="text-text">you</b> build. Then Lin, your owl tutor, asks why each connection holds, so you understand it instead of memorizing it.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <StartButton>Try it free, no signup</StartButton>
              <span className="text-sm text-text-2">Takes 1 minute · 18+ during beta</span>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md" aria-hidden>
            <div className="rounded-[28px] border border-border bg-surface p-5 shadow-[var(--shadow)]">
              <div className="flex items-center justify-between gap-2 text-sm font-bold">
                <span className="rounded-2xl border-2 border-green px-3 py-2">Sunlight</span>
                <span className="flex-1 border-t-2 border-dashed border-green" />
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">powers</span>
                <span className="flex-1 border-t-2 border-dashed border-green" />
                <span className="rounded-2xl border-2 border-amber px-3 py-2">Glucose</span>
              </div>
              <div className="mt-5 flex items-end gap-2">
                <Lin size={36} mood="curious" />
                <div className="rounded-2xl rounded-bl-md border border-border bg-surface-2 px-4 py-2.5 text-[15px]">How does sunlight end up as sugar in the plant?</div>
              </div>
              <div className="mt-3 flex justify-end">
                <div className="rounded-2xl rounded-br-md bg-navy px-4 py-2.5 text-[15px] text-cream">Chlorophyll captures the light energy and the plant uses it to turn CO₂ into glucose!</div>
              </div>
              <div className="mt-3 flex items-end gap-2">
                <Lin size={36} mood="celebrate" />
                <div className="rounded-2xl rounded-bl-md border border-green bg-green-soft px-4 py-2.5 text-[15px]">Yes! +1 star lit in your sky.</div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-surface-2 py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center text-3xl font-bold">How it works</h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-[var(--radius-card)] border border-border bg-surface p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-primary text-on-primary font-extrabold">{i + 1}</span>
                    <s.icon className="size-6 text-primary" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-text-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-center text-3xl font-bold">Made to make it stick</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-6">
                <f.icon className="size-7 shrink-0 text-primary" aria-hidden />
                <div>
                  <h3 className="text-lg font-bold">{f.title}</h3>
                  <p className="mt-1 text-text-2">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-20 text-center">
          <Lock className="mx-auto size-8 text-primary" aria-hidden />
          <h2 className="mt-3 text-2xl font-bold">Your notes are yours</h2>
          <p className="mx-auto mt-2 max-w-xl text-text-2">Private by default. Never sold. Export or delete everything anytime. No ads, no trackers.</p>
          <div className="mt-8">
            <StartButton>Start connecting ideas</StartButton>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-sm text-text-2">
        <p>Linkly beta · for learners 18+</p>
        <p className="mt-2 flex justify-center gap-4">
          <Link href="/privacy" className="hover:text-text">Privacy</Link>
          <Link href="/terms" className="hover:text-text">Terms</Link>
        </p>
      </footer>
    </div>
  );
}
