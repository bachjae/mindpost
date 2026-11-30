import Link from "next/link";
import { Check, Layers, Mic, PenLine, BookOpen, Zap } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { AppStart } from "@/components/AppStart";
import { ArtImage, type Art } from "@/components/NotebookArt";
import { ButtonLink } from "@/components/ui";
import { APP_BUILD } from "@/lib/api";

const STEPS: { art: Art; hue: number; title: string; body: string }[] = [
  { art: "books", hue: 5, title: "Bring your notes", body: "Paste them, upload a PDF or slides, snap a photo, or record the lecture." },
  { art: "brain", hue: 3, title: "Get clear study notes", body: "Linkly rewrites them with headings, key terms and questions to check yourself." },
  { art: "calculator", hue: 0, title: "Practise a little, daily", body: "A few minutes of questions a day, spaced so what you learn sticks." },
];

const WAYS = [
  { icon: BookOpen, hue: 5, title: "Learn step by step", body: "Read a section, then answer questions on it." },
  { icon: Layers, hue: 1, title: "Flashcards and quizzes", body: "Written from your notes, marked on the spot." },
  { icon: PenLine, hue: 0, title: "Explain it back", body: "Teach a topic and see exactly what you missed." },
  { icon: Mic, hue: 3, title: "Talk to your notes", body: "Ask out loud and hear the answer." },
];

/** A question from a real-looking set of notes, answered, inside the lavender card: what using Linkly looks like. */
function HeroPicture() {
  const options = ["Stomata", "Chlorophyll", "Glucose"];
  return (
    <figure aria-label="A quiz question Linkly wrote from photosynthesis notes, answered correctly" className="relative mx-auto w-full max-w-md">
      <div className="relative rounded-[2rem] bg-nb-5 p-5 pt-16 sm:p-7 sm:pt-20">
        <ArtImage art="books" className="absolute -right-6 -top-10 size-32 sm:-right-10 sm:size-40" />
        <ArtImage art="flask" className="absolute -bottom-8 -left-8 size-24 sm:-left-12 sm:size-28" />
        <span className="ui absolute left-5 top-5 rounded-pill bg-surface/80 px-3 py-1.5 text-[0.8125rem] font-bold sm:left-7 sm:top-7">Photosynthesis · 12 to practise</span>
        <div className="rounded-3xl bg-surface p-5 shadow-[0_18px_40px_-20px_rgb(24_23_29/0.35)]">
          <p className="ui text-[0.75rem] font-bold text-pick">NEW QUESTION</p>
          <p className="mt-1.5 text-[1.25rem] font-bold leading-snug">Which pigment absorbs light inside the chloroplast?</p>
          <ul className="mt-4 space-y-2.5">
            {options.map((o, i) => (
              <li key={o} data-state={i === 1 ? "right" : undefined} className="tile-duo ui flex items-center gap-3 px-3.5 py-3 text-[0.9375rem] font-semibold">
                <span className="flex size-7 items-center justify-center rounded-lg border-2 border-current/25 text-[0.75rem] font-bold opacity-70">{i === 1 ? <Check className="size-4" strokeWidth={3} /> : i + 1}</span>
                {o}
              </li>
            ))}
          </ul>
          <p className="ui mt-4 rounded-2xl bg-duo-soft px-4 py-3 text-[1rem] font-extrabold text-duo-text">Nice! +8 XP</p>
        </div>
      </div>
    </figure>
  );
}

export default function Landing() {
  if (APP_BUILD) return <AppStart />;
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header>
        <div className="mx-auto flex h-20 max-w-6xl items-center gap-3 px-5 sm:px-8">
          <Logo />
          <span className="ui rounded-pill bg-surface px-2.5 py-1 text-[0.75rem] font-semibold text-text-2">Beta</span>
          <Link href="/login" className="ui ml-auto flex h-11 items-center rounded-pill bg-surface px-5 text-[0.9375rem] font-semibold shadow-[var(--shadow)] hover:bg-surface-2">
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        <section className="grid grid-cols-1 items-center gap-14 pb-16 pt-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24 lg:pt-14">
          <div className="min-w-0">
            <h1 className="text-[2.75rem] tracking-[-0.04em] sm:text-[4.25rem]">Study from your own notes.</h1>
            <p className="mt-5 max-w-lg text-[1.125rem] leading-relaxed text-text-2 sm:text-[1.25rem]">Linkly turns your notes into clear study notes, then quizzes you a few minutes a day until they stick.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <ButtonLink href="/home" size="lg" className="h-14 w-full px-8 text-[1rem] sm:w-auto">
                Start with your notes
              </ButtonLink>
              <span className="ui text-[0.875rem] font-medium text-text-2">Free during the beta. No account needed.</span>
            </div>
          </div>
          <HeroPicture />
        </section>

        <section className="py-10" aria-labelledby="how-h">
          <h2 id="how-h" className="text-[2rem] sm:text-[2.5rem]">
            How it works
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((st) => (
              <li key={st.title} data-hue={st.hue} className="rounded-card p-6 text-ink" style={{ background: "var(--hue)" }}>
                <span className="flex size-20 items-center justify-center rounded-3xl bg-surface/60">
                  <ArtImage art={st.art} className="size-16" />
                </span>
                <h3 className="mt-6 text-[1.25rem]">{st.title}</h3>
                <p className="ui mt-2 text-[0.9375rem] font-medium leading-relaxed text-ink/65">{st.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="py-10" aria-labelledby="ways-h">
          <h2 id="ways-h" className="text-[2rem] sm:text-[2.5rem]">
            Every way to make it stick
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WAYS.map(({ icon: Icon, hue, title, body }) => (
              <li key={title} data-hue={hue} className="sheet p-6">
                <span className="flex size-12 items-center justify-center rounded-2xl text-ink" style={{ background: "var(--hue)" }}>
                  <Icon className="size-5" strokeWidth={2} aria-hidden />
                </span>
                <h3 className="mt-5 text-[1.0625rem]">{title}</h3>
                <p className="ui mt-1.5 text-[0.9375rem] leading-relaxed text-text-2">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="pb-16 pt-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-ink p-8 text-on-primary sm:p-12">
            <ArtImage art="brain" className="absolute -bottom-6 -right-4 size-36 opacity-90 sm:right-10 sm:size-48" />
            <div className="relative max-w-lg">
              <h2 className="text-[2rem] sm:text-[2.5rem]">Five minutes a day is enough.</h2>
              <p className="ui mt-2 text-[0.9375rem] opacity-70">Private. Never sold. Never used to train AI.</p>
              <ButtonLink href="/home" size="lg" variant="paper" className="mt-7 h-14 px-8 text-[1rem]">
                <Zap className="size-4 fill-current" aria-hidden /> Start now
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="ui mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-[0.8125rem] font-medium text-text-2 sm:px-8">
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
