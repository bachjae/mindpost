import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/AppShell";
import { AppStart } from "@/components/AppStart";
import { ArtImage, type Art } from "@/components/NotebookArt";
import { InteractiveHeroDemo } from "@/components/landing/InteractiveHeroDemo";
import { APP_BUILD } from "@/lib/api";

const WORKFLOW_STEPS: {
  index: string;
  phase: string;
  title: string;
  body: string;
  art: Art;
  hue: number;
  formats: string[];
}[] = [
  {
    index: "01",
    phase: "Ingest",
    title: "Drop raw notes, PDFs, slides, or lecture audio",
    body: "Paste rough bullet fragments, upload dense slide decks, snap whiteboard photos with OCR, or record live in class.",
    art: "books",
    hue: 5,
    formats: ["PDF & Slides", "Markdown", "Image OCR", "Voice Mic"],
  },
  {
    index: "02",
    phase: "Synthesise",
    title: "Compile clean guides, key terms, and visual maps",
    body: "Linkly structures chaos into numbered study sections, highlighted definitions, interactive concept graphs, and grounded questions.",
    art: "brain",
    hue: 1,
    formats: ["Study Guide", "Concept Nodes", "Self-Check", "Citations"],
  },
  {
    index: "03",
    phase: "Retain",
    title: "Lock in memory with five minutes of daily FSRS recall",
    body: "Every card adapts to your exact forgetting curve—combining active quiz prompts, written recall, and Explain-It-Back gap checks.",
    art: "calculator",
    hue: 0,
    formats: ["ts-fsrs v5", "Written Recall", "Pin Quiz", "Explain-It-Back"],
  },
];

const WAVEFORM_BARS = [28, 52, 76, 44, 90, 64, 38, 84, 96, 58, 42, 78, 66, 34, 88, 72, 48, 92, 60, 36, 70, 50, 32, 44];

const ARCHITECTURE_PILLARS = [
  {
    icon: Database,
    label: "LOCAL-FIRST VAULT",
    title: "Instant SQLite & IndexedDB storage",
    body: "Your notebooks live locally in your browser first—zero loading spinners, full offline reading, and one-click portable export.",
  },
  {
    icon: Cpu,
    label: "HYBRID AI ENGINE",
    title: "On-device speech & flexible models",
    body: "Run local Whisper transcription and browser synthesis out of the box, or connect your own Gemini key for deep reasoning.",
  },
  {
    icon: ShieldCheck,
    label: "STRICT ZERO-TRAINING",
    title: "Your coursework stays yours",
    body: "Notes, uploads, and voice sessions are never sold, never shared, and never used to train foundation models.",
  },
];

export default function Landing() {
  if (APP_BUILD) return <AppStart />;

  return (
    <div
      data-theme="dark"
      className="relative min-h-dvh overflow-x-clip bg-[#090a0f] text-[#f4f5f8] selection:bg-[#7c66dc]/35 selection:text-white"
    >
      {/* Ambient Obsidian Architecture: Radial Indigo/Emerald Light Beams + Masked Hairline Grid */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute inset-x-0 -top-40 h-[42rem]"
          style={{
            background:
              "radial-gradient(ellipse 68% 52% at 50% 0%, rgba(124, 102, 220, 0.24), rgba(56, 189, 248, 0.06) 48%, transparent 76%)",
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-[38rem] opacity-[0.22]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(ellipse 70% 60% at 50% 18%, #000 18%, transparent 78%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 18%, #000 18%, transparent 78%)",
          }}
        />
      </div>

      {/* Floating Frosted-Glass Top Navigation Bar */}
      <header className="sticky top-3 z-40 mx-auto max-w-6xl px-4 pt-1 sm:px-6">
        <div className="glass flex h-14 items-center justify-between gap-3 rounded-2xl border border-white/[0.09] bg-[#0c0e16]/80 px-4 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link href="/" aria-label="Linkly" className="text-[#f4f5f8] transition-opacity hover:opacity-90">
              <Logo />
            </Link>
            <span className="mono hidden rounded-full border border-[#7c66dc]/35 bg-[#7c66dc]/15 px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide text-[#c7baff] sm:inline-flex">
              BETA
            </span>
          </div>

          <nav aria-label="Marketing sections" className="hidden items-center gap-6 text-[0.84375rem] font-medium text-[#989fb0] md:flex">
            <a href="#features" className="transition-colors hover:text-white">
              Features
            </a>
            <a href="#workflow" className="transition-colors hover:text-white">
              Workflow
            </a>
            <a href="#privacy" className="transition-colors hover:text-white">
              Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-3 text-[0.84375rem] font-medium text-[#b6bccb] transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Sign in
            </Link>
            <Link
              href="/home"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-white/[0.07] px-3.5 text-[0.84375rem] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all hover:border-white/[0.22] hover:bg-white/[0.12]"
            >
              Open app
              <ArrowRight className="size-3.5 text-[#a799f0]" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero Section */}
        <section className="grid grid-cols-1 items-center gap-12 pb-20 pt-10 lg:grid-cols-[1.04fr_1fr] lg:gap-14 lg:pb-28 lg:pt-16">
          <div className="min-w-0">
            {/* Luminous Pill Eyebrow */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#7c66dc]/35 bg-[#7c66dc]/[0.11] px-3.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#8d79e6] opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-[#9d8df2]" />
              </span>
              <span className="mono text-[0.6875rem] font-semibold tracking-[0.08em] text-[#d5ccff] uppercase">
                Local-First · Spaced Repetition · AI Study Engine
              </span>
            </div>

            <h1 className="mt-6 bg-gradient-to-b from-white via-[#f4f5f8] to-[#9aa2b8] bg-clip-text text-[2.75rem] font-extrabold leading-[1.04] tracking-[-0.04em] text-transparent sm:text-[4.125rem] lg:text-[4.35rem]">
              Study from your own notes.
            </h1>

            <p className="mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-[#989fb0] sm:text-[1.1875rem]">
              Turn messy lecture notes, PDFs, slides, and voice recordings into structured study guides, interactive concept diagrams, and five-minute daily recall sessions that make everything stick.
            </p>

            {/* Primary CTA + Secondary Action */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/home"
                className="btn-accent group inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#9d8df2]/45 bg-gradient-to-b from-[#8b77e8] to-[#6d56d1] px-6 text-[0.96875rem] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_28px_-6px_rgba(124,102,220,0.55)] transition-all hover:brightness-110 active:scale-[0.99] sm:w-auto"
              >
                Start with your notes
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>

              <a
                href="#features"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-5 text-[0.9375rem] font-medium text-[#d0d5e2] transition-colors hover:border-white/[0.18] hover:bg-white/[0.07] hover:text-white sm:w-auto"
              >
                Explore the workspace
              </a>
            </div>

            {/* Keyboard & Trust Micro-Copy */}
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-[#7c8498]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-emerald-400" aria-hidden />
                Free in beta
              </span>
              <span aria-hidden className="text-white/15">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="size-3.5 text-[#9d8df2]" aria-hidden />
                No account required
              </span>
              <span aria-hidden className="text-white/15">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="size-3.5 text-sky-400" aria-hidden />
                Private by design
              </span>
            </div>
          </div>

          {/* Interactive Live Study & Quiz Widget (<figure>) */}
          <InteractiveHeroDemo />
        </section>

        {/* Linear / Raycast Precision Bento Grid ("Built for deep retention") */}
        <section id="features" aria-labelledby="bento-heading" className="scroll-mt-24 py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="mono text-[0.75rem] font-semibold tracking-[0.1em] text-[#9d8df2] uppercase">
              PRECISION STUDY ENGINE
            </p>
            <h2
              id="bento-heading"
              className="mt-2.5 text-[2rem] font-bold tracking-[-0.03em] text-[#f4f5f8] sm:text-[2.625rem]"
            >
              Built for deep retention.
            </h2>
            <p className="mt-3 text-[1rem] leading-relaxed text-[#989fb0] sm:text-[1.0625rem]">
              Every tool inside Linkly works off one unified knowledge graph built from your coursework—so reading, mapping, quizzing, and speaking reinforce the exact same concepts.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Bento 1 (7 cols): Structured Study Guides from Messy Inputs */}
            <article className="group relative flex flex-col justify-between overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[#10131d] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-[#7c66dc]/40 lg:col-span-7 sm:p-7">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full opacity-50 blur-3xl transition-opacity group-hover:opacity-80"
                style={{ background: "radial-gradient(circle, rgba(124,102,220,0.22), transparent 70%)" }}
              />

              <div className="relative">
                <div className="flex items-center gap-2 text-[0.75rem] font-semibold text-[#b4a6ff]">
                  <BookOpen className="size-4" aria-hidden />
                  <span className="mono tracking-wider uppercase">Structured Study Guides</span>
                </div>
                <h3 className="mt-2 text-[1.3125rem] font-semibold tracking-[-0.02em] text-white">
                  Messy lecture dumps become crystal-clear study guides
                </h3>
                <p className="mt-1.5 max-w-xl text-[0.9375rem] leading-relaxed text-[#989fb0]">
                  Upload raw transcripts, half-typed notes, or dense PDFs. Linkly extracts hierarchy, highlights core definitions, and attaches self-check prompts to every section.
                </p>
              </div>

              {/* Miniature UI Mockup: Raw Notes -> Structured Markdown */}
              <div className="relative mt-6 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[0.88fr_auto_1.12fr]">
                {/* Raw Messy Source */}
                <div className="rounded-xl border border-white/[0.07] bg-[#0b0d14] p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                    <span className="mono inline-flex items-center gap-1.5 text-[0.6875rem] text-[#7c8498]">
                      <FileText className="size-3 text-[#8e96aa]" aria-hidden />
                      lec07_raw_notes.txt
                    </span>
                    <span className="mono rounded bg-white/[0.05] px-1.5 py-0.5 text-[0.625rem] text-[#868da0]">
                      RAW
                    </span>
                  </div>
                  <div className="mono mt-2.5 space-y-1.5 text-[0.6875rem] leading-relaxed text-[#7c8498]">
                    <p>- gibbs free energy ΔG = ΔH - TΔS</p>
                    <p>- if ΔG &lt; 0 spont!! exergonic</p>
                    <p>- ATP -&gt; ADP + Pi (-30.5 kJ/mol)</p>
                    <p>- couples endergonic rxns in cell??</p>
                  </div>
                </div>

                {/* Synthesis Beam Connector */}
                <div aria-hidden className="hidden flex-col items-center justify-center sm:flex">
                  <div className="flex size-8 items-center justify-center rounded-full border border-[#7c66dc]/45 bg-[#7c66dc]/20 text-[#cbbfff] shadow-[0_0_20px_rgba(124,102,220,0.4)]">
                    <Sparkles className="size-3.5" />
                  </div>
                </div>

                {/* Structured Guide Output */}
                <div className="rounded-xl border border-[#7c66dc]/30 bg-gradient-to-b from-[#161a29] to-[#111420] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono text-[0.625rem] font-semibold tracking-wider text-emerald-300 uppercase">
                      01 · Bioenergetics
                    </span>
                    <span className="mono rounded-full bg-[#7c66dc]/20 px-2 py-0.5 text-[0.625rem] text-[#d3c8ff]">
                      3 cards linked
                    </span>
                  </div>
                  <p className="mt-1.5 text-[0.8125rem] font-semibold text-white">ATP Energetic Coupling</p>
                  <p className="mt-1.5 text-[0.75rem] leading-relaxed text-[#c3c9d8]">
                    Spontaneous{" "}
                    <span className="rounded bg-[#7c66dc]/30 px-1 py-0.5 font-medium text-[#eae4ff]">
                      exergonic reactions (ΔG &lt; 0)
                    </span>{" "}
                    drive unfavourable syntheses via{" "}
                    <span className="rounded bg-emerald-500/20 px-1 py-0.5 font-medium text-emerald-200">
                      ATP hydrolysis (−30.5 kJ·mol⁻¹)
                    </span>
                    .
                  </p>
                </div>
              </div>
            </article>

            {/* Bento 2 (5 cols): FSRS Spaced Repetition Timeline */}
            <article className="group relative flex flex-col justify-between overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[#10131d] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-emerald-400/35 lg:col-span-5 sm:p-7">
              <div
                aria-hidden
                className="pointer-events-none absolute -left-12 -top-12 size-56 rounded-full opacity-45 blur-3xl transition-opacity group-hover:opacity-75"
                style={{ background: "radial-gradient(circle, rgba(16,185,129,0.2), transparent 70%)" }}
              />

              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="mono inline-flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-wider text-emerald-300 uppercase">
                    <Zap className="size-3.5" aria-hidden />
                    FSRS Memory Curve
                  </span>
                  <span className="mono rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-300">
                    94.2% retention
                  </span>
                </div>
                <h3 className="mt-2 text-[1.3125rem] font-semibold tracking-[-0.02em] text-white">
                  Reviews timed to the exact day before you forget
                </h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-[#989fb0]">
                  Powered by <span className="mono text-[0.84375rem] text-[#d5d9e6]">ts-fsrs</span>: each successful recall multiplies memory stability while missed concepts loop back immediately.
                </p>
              </div>

              {/* Miniature SVG Retention Curve + Interval Chips */}
              <div className="relative mt-6 rounded-xl border border-white/[0.07] bg-[#0b0d14] p-4">
                <div className="flex items-center justify-between text-[0.6875rem]">
                  <span className="mono text-[#8e96aa]">RETRIEVABILITY R(t)</span>
                  <span className="mono text-emerald-300">1d → 4d → 14d → 45d</span>
                </div>

                <svg
                  viewBox="0 0 340 108"
                  className="mt-2.5 h-24 w-full overflow-visible"
                  aria-hidden
                >
                  <defs>
                    <linearGradient id="fsrsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c66dc" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#7c66dc" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {/* 90% Target Retention Threshold */}
                  <line
                    x1="0"
                    y1="78"
                    x2="340"
                    y2="78"
                    stroke="rgba(255,255,255,0.14)"
                    strokeDasharray="3 4"
                  />
                  <text x="278" y="73" fill="#7c8498" fontSize="9" fontFamily="monospace">
                    90% floor
                  </text>

                  {/* Area under curve */}
                  <path
                    d="M 8 14 Q 34 62 58 76 L 58 14 Q 100 56 142 74 L 142 14 Q 202 48 248 70 L 248 14 Q 298 34 334 46 L 334 98 L 8 98 Z"
                    fill="url(#fsrsFill)"
                  />

                  {/* Sawtooth Memory Reinforcement Curve */}
                  <path
                    d="M 8 14 Q 34 62 58 76 L 58 14 Q 100 56 142 74 L 142 14 Q 202 48 248 70 L 248 14 Q 298 34 334 46"
                    fill="none"
                    stroke="#8d79e6"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Review Reinforcement Nodes */}
                  {[
                    { cx: 8, cy: 14 },
                    { cx: 58, cy: 14 },
                    { cx: 142, cy: 14 },
                    { cx: 248, cy: 14 },
                  ].map((pt, i) => (
                    <g key={i}>
                      <circle cx={pt.cx} cy={pt.cy} r="5.5" fill="rgba(16,185,129,0.22)" />
                      <circle cx={pt.cx} cy={pt.cy} r="3" fill="#34d399" />
                    </g>
                  ))}
                </svg>

                <div className="mt-2 grid grid-cols-4 gap-1.5 border-t border-white/[0.06] pt-2.5 text-center">
                  {[
                    { step: "Review 1", ivl: "+1d" },
                    { step: "Review 2", ivl: "+4d" },
                    { step: "Review 3", ivl: "+14d" },
                    { step: "Review 4", ivl: "+45d" },
                  ].map((item) => (
                    <div key={item.step} className="rounded-md bg-white/[0.03] py-1">
                      <div className="mono text-[0.6875rem] font-semibold text-white">{item.ivl}</div>
                      <div className="text-[0.625rem] text-[#7c8498]">{item.step}</div>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* Bento 3 (5 cols): Interactive Visual Diagrams & Concept Maps */}
            <article className="group relative flex flex-col justify-between overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[#10131d] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-sky-400/35 lg:col-span-5 sm:p-7">
              <div
                aria-hidden
                className="pointer-events-none absolute -bottom-16 -right-12 size-56 rounded-full opacity-45 blur-3xl transition-opacity group-hover:opacity-75"
                style={{ background: "radial-gradient(circle, rgba(14,165,233,0.2), transparent 70%)" }}
              />

              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <span className="mono inline-flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-wider text-sky-300 uppercase">
                    <GitBranch className="size-3.5" aria-hidden />
                    Visual Concept Maps
                  </span>
                  <span className="mono rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[0.6875rem] text-[#9ea6b8]">
                    Pin-Test Mode
                  </span>
                </div>
                <h3 className="mt-2 text-[1.3125rem] font-semibold tracking-[-0.02em] text-white">
                  See how ideas connect—then blank the labels to test yourself
                </h3>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-[#989fb0]">
                  Every notebook renders interactive diagrams and editable React Flow concept graphs where you can step through processes or hide pins for active visual recall.
                </p>
              </div>

              {/* Miniature Node-and-Edge Graph Mockup */}
              <div
                className="relative mt-6 overflow-hidden rounded-xl border border-white/[0.07] bg-[#0b0d14] p-4"
                style={{
                  backgroundImage: "radial-gradient(rgba(255,255,255,0.1) 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                <svg viewBox="0 0 320 138" className="h-36 w-full" aria-hidden>
                  {/* Directed Glow Edges */}
                  <path
                    d="M 100 36 C 122 36, 124 68, 156 68"
                    fill="none"
                    stroke="rgba(124,102,220,0.65)"
                    strokeWidth="1.75"
                  />
                  <path
                    d="M 100 102 C 122 102, 124 68, 156 68"
                    fill="none"
                    stroke="rgba(56,189,248,0.55)"
                    strokeWidth="1.75"
                    strokeDasharray="4 3"
                  />
                  <path
                    d="M 228 68 L 254 68"
                    fill="none"
                    stroke="rgba(16,185,129,0.7)"
                    strokeWidth="1.75"
                  />

                  {/* Node 1: Glycolysis */}
                  <g transform="translate(8, 18)">
                    <rect width="92" height="36" rx="9" fill="#151928" stroke="rgba(124,102,220,0.6)" />
                    <circle cx="14" cy="18" r="3.5" fill="#9d8df2" />
                    <text x="24" y="21" fill="#f4f5f8" fontSize="10" fontWeight="600">
                      Glycolysis
                    </text>
                  </g>

                  {/* Node 2: O2 Input */}
                  <g transform="translate(8, 84)">
                    <rect width="92" height="36" rx="9" fill="#131824" stroke="rgba(56,189,248,0.45)" />
                    <circle cx="14" cy="18" r="3.5" fill="#38bdf8" />
                    <text x="24" y="21" fill="#d5d9e6" fontSize="10" fontWeight="500">
                      NADH + O₂
                    </text>
                  </g>

                  {/* Central Hub Node: Cristae */}
                  <g transform="translate(154, 48)">
                    <rect width="76" height="40" rx="10" fill="#1b1833" stroke="#8d79e6" strokeWidth="1.5" />
                    <text x="38" y="18" textAnchor="middle" fill="#c7baff" fontSize="8" fontFamily="monospace">
                      PIN #3
                    </text>
                    <text x="38" y="31" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">
                      ETC Pump
                    </text>
                  </g>

                  {/* Output Node: 32 ATP */}
                  <g transform="translate(254, 50)">
                    <rect width="58" height="36" rx="9" fill="rgba(16,185,129,0.14)" stroke="rgba(52,211,153,0.65)" />
                    <text x="29" y="22" textAnchor="middle" fill="#6ee7b7" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                      32 ATP
                    </text>
                  </g>
                </svg>
              </div>
            </article>

            {/* Bento 4 (7 cols): Socratic Voice Tutor & Explain-It-Back */}
            <article className="group relative flex flex-col justify-between overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[#10131d] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-[#8d79e6]/45 lg:col-span-7 sm:p-7">
              <div
                aria-hidden
                className="pointer-events-none absolute -bottom-20 left-1/3 size-64 rounded-full opacity-45 blur-3xl transition-opacity group-hover:opacity-80"
                style={{ background: "radial-gradient(circle, rgba(139,92,246,0.22), transparent 70%)" }}
              />

              <div className="relative">
                <div className="flex items-center gap-2 text-[0.75rem] font-semibold text-[#c4b5fd]">
                  <AudioLines className="size-4" aria-hidden />
                  <span className="mono tracking-wider uppercase">Socratic Voice &amp; Explain-It-Back</span>
                </div>
                <h3 className="mt-2 text-[1.3125rem] font-semibold tracking-[-0.02em] text-white">
                  Teach the topic out loud and spot every missing link
                </h3>
                <p className="mt-1.5 max-w-xl text-[0.9375rem] leading-relaxed text-[#989fb0]">
                  Speak or type your explanation from memory. Linkly grades your conceptual coverage against your own notes, affirming what you nailed and pinpointing what you left out.
                </p>
              </div>

              {/* Miniature UI Mockup: Voice Waveform + Gap-Detection Rubric */}
              <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[0.82fr_1.18fr]">
                {/* Voice Studio Card */}
                <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#0b0d14] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-medium text-white">
                      <span className="flex size-5 items-center justify-center rounded-full bg-[#7c66dc]/25 text-[#b8abff]">
                        <Mic className="size-3" aria-hidden />
                      </span>
                      Explain mode
                    </span>
                    <span className="mono text-[0.6875rem] text-emerald-300">00:42</span>
                  </div>

                  {/* Audio Waveform Bars */}
                  <div aria-hidden className="my-4 flex h-10 items-center justify-between gap-1 px-1">
                    {WAVEFORM_BARS.map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full"
                        style={{
                          height: `${h}%`,
                          background:
                            i % 3 === 0
                              ? "linear-gradient(to top, #7c66dc, #34d399)"
                              : "rgba(157, 141, 242, 0.45)",
                        }}
                      />
                    ))}
                  </div>

                  <p className="text-[0.6875rem] leading-snug text-[#848c9f]">
                    &ldquo;…protons flow back through ATP synthase down the electrochemical gradient…&rdquo;
                  </p>
                </div>

                {/* Instant Gap-Detection Rubric Card */}
                <div className="rounded-xl border border-white/[0.08] bg-[#141724] p-3.5">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <span className="mono text-[0.6875rem] font-semibold text-[#d5d9e6]">GAP RUBRIC</span>
                    <span className="mono rounded-full bg-emerald-500/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-300">
                      Coverage 86%
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-2 text-[0.75rem]">
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.07] px-2.5 py-2 text-emerald-100">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-400" aria-hidden />
                      <span>
                        <strong className="font-semibold text-emerald-300">You explained:</strong> Proton motive force across inner cristae membrane.
                      </span>
                    </div>

                    <div className="flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-500/[0.08] px-2.5 py-2 text-amber-100">
                      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-amber-300" aria-hidden />
                      <span>
                        <strong className="font-semibold text-amber-300">You left out:</strong> O₂ serves as the final electron acceptor forming H₂O.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* 3-Step Workflow Rail ("How it works") */}
        <section id="workflow" aria-labelledby="workflow-heading" className="scroll-mt-24 border-t border-white/[0.07] py-16 lg:py-24">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="mono text-[0.75rem] font-semibold tracking-[0.1em] text-[#9d8df2] uppercase">
                THREE-STAGE WORKFLOW
              </p>
              <h2
                id="workflow-heading"
                className="mt-2 text-[2rem] font-bold tracking-[-0.03em] text-[#f4f5f8] sm:text-[2.5rem]"
              >
                From raw capture to exam-ready recall.
              </h2>
            </div>
            <p className="max-w-md text-[0.9375rem] leading-relaxed text-[#989fb0]">
              No manual card formatting or rigid folder hierarchies—bring what you already have from lecture and start practising in seconds.
            </p>
          </div>

          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {WORKFLOW_STEPS.map((step) => (
              <li
                key={step.index}
                data-hue={step.hue}
                className="card-hue relative flex flex-col justify-between rounded-[1.35rem] border border-white/[0.08] bg-[#10131d] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="mono inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[0.75rem] font-semibold text-white">
                      <span className="text-[#9d8df2]">{step.index}</span>
                      <span>{step.phase}</span>
                    </span>
                    <span className="emblem-hue flex size-11 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.05]">
                      <ArtImage art={step.art} className="size-6" />
                    </span>
                  </div>

                  <h3 className="mt-5 text-[1.1875rem] font-semibold leading-snug tracking-[-0.018em] text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-[#989fb0]">{step.body}</p>
                </div>

                <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-4">
                  {step.formats.map((fmt) => (
                    <span
                      key={fmt}
                      className="mono rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[0.6875rem] text-[#aeb5c6]"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Privacy & Local-AI Architecture Strip */}
        <section id="privacy" aria-labelledby="privacy-heading" className="scroll-mt-24 border-t border-white/[0.07] py-16">
          <div className="mb-8 max-w-xl">
            <p className="mono text-[0.75rem] font-semibold tracking-[0.1em] text-emerald-300 uppercase">
              LOCAL-FIRST ARCHITECTURE
            </p>
            <h2 id="privacy-heading" className="mt-2 text-[1.75rem] font-bold tracking-[-0.025em] text-white sm:text-[2.125rem]">
              Engineered for speed, offline resilience, and total privacy.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {ARCHITECTURE_PILLARS.map(({ icon: Icon, label, title, body }) => (
              <div
                key={label}
                className="rounded-2xl border border-white/[0.07] bg-[#0d1019] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-[#a799f0]">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="mono text-[0.6875rem] font-semibold tracking-wider text-[#8e96aa]">{label}</span>
                </div>
                <h3 className="mt-3.5 text-[1.0625rem] font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-[#989fb0]">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing Obsidian Glass Callout */}
        <section className="pb-20 pt-6">
          <div className="relative overflow-hidden rounded-[1.75rem] border border-white/[0.12] bg-gradient-to-br from-[#151828] via-[#0f111c] to-[#0b0d15] p-8 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] sm:p-12 lg:p-14">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full opacity-75 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(124,102,220,0.34), rgba(16,185,129,0.12) 55%, transparent 72%)",
              }}
            />

            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2.5">
                  <span
                    data-hue={5}
                    className="emblem-hue flex size-11 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.06]"
                  >
                    <ArtImage art="brain" className="size-6" />
                  </span>
                  <span className="mono text-[0.75rem] font-semibold tracking-wider text-[#c5b8ff] uppercase">
                    Ready in seconds · No sign-up wall
                  </span>
                </div>

                <h2 className="mt-4 text-[2rem] font-extrabold tracking-[-0.035em] text-white sm:text-[2.75rem]">
                  Five minutes a day is enough.
                </h2>
                <p className="mt-2.5 text-[1rem] text-[#a3aab9]">
                  Private. Never sold. Never used to train AI.
                </p>
              </div>

              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Link
                  href="/home"
                  className="btn-accent group inline-flex h-13 items-center justify-center gap-2.5 rounded-xl border border-[#9d8df2]/45 bg-gradient-to-b from-[#8b77e8] to-[#6d56d1] px-7 text-[1rem] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_28px_-6px_rgba(124,102,220,0.55)] transition-all hover:brightness-110"
                >
                  <Zap className="size-4 fill-current" aria-hidden />
                  Start with your notes
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Crisp Minimal Obsidian Footer */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-[#07080c]/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[0.8125rem] text-[#7c8498] sm:px-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Logo className="text-[1rem] text-[#e2e5ef]" />
            <span aria-hidden className="text-white/15">
              ·
            </span>
            <span>Linkly · 18+ during the beta</span>
          </div>

          <div className="flex items-center gap-6 font-medium">
            <Link href="/home" className="transition-colors hover:text-white">
              Open app
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-white">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
