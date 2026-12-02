"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Layers,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { ArtImage, type Art } from "@/components/NotebookArt";
import { cn } from "@/lib/util";

type DemoTab = "quiz" | "guide" | "srs";

interface DemoDeck {
  id: string;
  subject: string;
  course: string;
  art: Art;
  hue: number;
  sourceRef: string;
  question: string;
  options: string[];
  correctIndex: number;
  rationale: string;
  guideSection: string;
  guideTitle: string;
  guideSummary: {
    lead: string;
    highlightA: string;
    mid: string;
    highlightB: string;
    tail: string;
  };
  keyTerms: { term: string; def: string }[];
  flashcard: {
    front: string;
    back: string;
    baseStabilityDays: number;
    intervals: { label: string; ivl: string; stability: number; retrievability: number }[];
  };
}

const DECKS: DemoDeck[] = [
  {
    id: "bio",
    subject: "Biology",
    course: "BIO 201 · Cellular Energetics",
    art: "flask",
    hue: 1,
    sourceRef: "lecture_04_chloroplast.pdf · p. 12",
    question: "Which pigment directly drives charge separation inside the photosystem reaction centre?",
    options: ["Carotenoids", "Chlorophyll a", "Anthocyanin"],
    correctIndex: 1,
    rationale:
      "Chlorophyll a (P680 / P700) donates the excited electron at the reaction centre; carotenoids act as accessory antenna pigments.",
    guideSection: "SECTION 02 · THYLAKOID MEMBRANE",
    guideTitle: "Light-harvesting vs. reaction-centre photochemistry",
    guideSummary: {
      lead: "Antenna complexes funnel photon energy via resonance transfer toward ",
      highlightA: "Chlorophyll a (P680)",
      mid: ", triggering primary photo-oxidation and pumping protons to drive ",
      highlightB: "chemiosmotic ATP synthesis",
      tail: " across the thylakoid lumen.",
    },
    keyTerms: [
      { term: "P680 / P700", def: "Specialized chlorophyll a dimers that initiate linear electron flow." },
      { term: "Photolysis", def: "Splitting of H₂O at PSII releasing O₂, 4 H⁺, and replacement electrons." },
    ],
    flashcard: {
      front: "Why does cyclic electron flow around PSI produce ATP without generating NADPH or O₂?",
      back: "Electrons from ferredoxin cycle back through the cytochrome b6f complex, pumping H⁺ into the lumen without splitting H₂O at PSII or reducing NADP⁺.",
      baseStabilityDays: 6.4,
      intervals: [
        { label: "Again", ivl: "10m", stability: 1.2, retrievability: 86 },
        { label: "Hard", ivl: "3d", stability: 4.8, retrievability: 92 },
        { label: "Good", ivl: "9d", stability: 11.4, retrievability: 96 },
        { label: "Easy", ivl: "21d", stability: 24.6, retrievability: 99 },
      ],
    },
  },
  {
    id: "econ",
    subject: "Economics",
    course: "ECON 102 · Monetary Policy",
    art: "calculator",
    hue: 0,
    sourceRef: "macro_week7_slides.pdf · slide 19",
    question: "When a central bank raises its policy rate, what responds first in the transmission channel?",
    options: [
      "Short-term interbank borrowing costs rise",
      "Long-run potential output expands",
      "Real money balances permanently double",
    ],
    correctIndex: 0,
    rationale:
      "Overnight interbank rates reprice immediately via reserve remuneration, passing through to credit spreads before aggregate demand adjusts.",
    guideSection: "SECTION 01 · TRANSMISSION MECHANISM",
    guideTitle: "From overnight reserve corridors to aggregate demand",
    guideSummary: {
      lead: "Raising the administered corridor floor lifts ",
      highlightA: "overnight interbank rates",
      mid: " within minutes, steepening real borrowing costs and cooling ",
      highlightB: "interest-sensitive investment",
      tail: " over subsequent quarters.",
    },
    keyTerms: [
      { term: "Taylor Rule", def: "Policy-rate benchmark linking nominal rates to inflation and output gaps." },
      { term: "Neutral Rate (r*)", def: "Real interest rate consistent with stable inflation at full employment." },
    ],
    flashcard: {
      front: "How does a higher real interest rate dampen current consumption via intertemporal substitution?",
      back: "A higher real return on saving raises the opportunity cost of present consumption relative to future consumption, shifting households toward saving.",
      baseStabilityDays: 9.2,
      intervals: [
        { label: "Again", ivl: "15m", stability: 1.8, retrievability: 85 },
        { label: "Hard", ivl: "4d", stability: 6.5, retrievability: 93 },
        { label: "Good", ivl: "14d", stability: 16.8, retrievability: 97 },
        { label: "Easy", ivl: "32d", stability: 34.0, retrievability: 99 },
      ],
    },
  },
  {
    id: "cs",
    subject: "Systems",
    course: "CS 441 · Distributed Consensus",
    art: "brain",
    hue: 5,
    sourceRef: "raft_notes.md · lines 84–118",
    question: "Why does Raft require a candidate's log to be at least as up-to-date as a majority of voters?",
    options: [
      "To bypass TCP checksums on follower sockets",
      "So committed entries never need to flow to the leader",
      "To compact snapshots in constant O(1) memory",
    ],
    correctIndex: 1,
    rationale:
      "Raft enforces unidirectional log replication: the Leader Completeness invariant guarantees every elected leader already holds all committed entries.",
    guideSection: "SECTION 03 · SAFETY INVARIANTS",
    guideTitle: "Election restriction & Leader Completeness",
    guideSummary: {
      lead: "Voters deny RequestVote RPCs if the candidate carries an older ",
      highlightA: "lastLogTerm or length",
      mid: ", guaranteeing ",
      highlightB: "Leader Completeness",
      tail: " without post-election state reconciliation.",
    },
    keyTerms: [
      { term: "Quorum Intersection", def: "Any two majorities share ≥ 1 server holding the latest committed entry." },
      { term: "Log Matching", def: "Identical index and term imply identical prefix across all prior entries." },
    ],
    flashcard: {
      front: "Why won't a Raft leader commit log entries from an earlier term solely by counting replicas?",
      back: "An old-term entry replicated on a majority could still be overwritten if a leader with a higher lastLogTerm wins election; Raft commits current-term entries first.",
      baseStabilityDays: 4.5,
      intervals: [
        { label: "Again", ivl: "10m", stability: 1.1, retrievability: 84 },
        { label: "Hard", ivl: "2d", stability: 3.6, retrievability: 91 },
        { label: "Good", ivl: "7d", stability: 9.5, retrievability: 96 },
        { label: "Easy", ivl: "18d", stability: 21.0, retrievability: 99 },
      ],
    },
  },
];

const TABS: { id: DemoTab; label: string; icon: typeof Zap }[] = [
  { id: "quiz", label: "Live Quiz", icon: Zap },
  { id: "guide", label: "Study Guide", icon: BookOpen },
  { id: "srs", label: "Spaced Recall", icon: Layers },
];

export function InteractiveHeroDemo() {
  const [tab, setTab] = useState<DemoTab>("quiz");
  const [deckIdx, setDeckIdx] = useState(0);
  // Start with Q1 unread so visitors feel invited to click immediately — or pre-select?
  // Starting unanswered with pulsing keycaps makes every click feel responsive; let's also track XP!
  const [picked, setPicked] = useState<number | null>(null);
  const [xp, setXp] = useState(140);
  const [xpFlash, setXpFlash] = useState(false);
  const [awardedDecks, setAwardedDecks] = useState<Record<string, boolean>>({});
  const [flipped, setFlipped] = useState(false);
  const [ratedIdx, setRatedIdx] = useState<number | null>(2);

  const deck = DECKS[deckIdx];
  const answered = picked !== null;
  const isCorrect = picked === deck.correctIndex;

  function selectOption(index: number) {
    if (picked === index) return;
    setPicked(index);
    if (index === deck.correctIndex && !awardedDecks[deck.id]) {
      setAwardedDecks((prev) => ({ ...prev, [deck.id]: true }));
      setXp((prev) => prev + 10);
      setXpFlash(true);
      setTimeout(() => setXpFlash(false), 750);
    }
  }

  function selectDeck(nextIdx: number) {
    setDeckIdx(nextIdx);
    setPicked(null);
    setFlipped(false);
    setRatedIdx(2);
  }

  function nextQuestion() {
    selectDeck((deckIdx + 1) % DECKS.length);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (tab === "quiz") {
      if (e.key === "1" || e.key === "2" || e.key === "3") {
        e.preventDefault();
        selectOption(Number(e.key) - 1);
      } else if (e.key === "Enter" && answered) {
        e.preventDefault();
        nextQuestion();
      }
    } else if (tab === "srs" && e.key === " ") {
      e.preventDefault();
      setFlipped((f) => !f);
    }
  }

  const activeSchedule = ratedIdx !== null ? deck.flashcard.intervals[ratedIdx] : null;

  return (
    <figure
      aria-label="Interactive Linkly study workspace preview"
      onKeyDown={handleKeyDown}
      className="relative mx-auto w-full max-w-[34rem] outline-none"
    >
      {/* Ambient Obsidian Indigo + Emerald Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[2rem] opacity-80 blur-2xl"
        style={{
          background:
            "radial-gradient(60% 55% at 75% 15%, rgba(124, 102, 220, 0.32), transparent 70%), radial-gradient(55% 50% at 20% 85%, rgba(16, 185, 129, 0.18), transparent 72%)",
        }}
      />

      {/* Precision Window Shell */}
      <div className="relative overflow-hidden rounded-[1.35rem] border border-white/[0.11] bg-[#0d0f17]/95 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-xl">
        {/* Top Specular Edge */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#a78bfa]/65 to-transparent"
        />

        {/* Window Chrome Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div aria-hidden className="hidden items-center gap-1.5 sm:flex">
              <span className="size-2.5 rounded-full bg-white/[0.14]" />
              <span className="size-2.5 rounded-full bg-white/[0.14]" />
              <span className="size-2.5 rounded-full bg-white/[0.14]" />
            </div>
            <span
              data-hue={deck.hue}
              className="emblem-hue flex size-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/[0.06]"
            >
              <ArtImage art={deck.art} className="size-4" />
            </span>
            <span className="truncate text-[0.8125rem] font-medium text-[#d5d9e6]">{deck.course}</span>
          </div>

          {/* Live XP Telemetry Pill */}
          <div
            className={cn(
              "mono inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.75rem] font-semibold transition-all duration-300",
              xpFlash
                ? "scale-105 border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.55)]"
                : "border-white/[0.09] bg-white/[0.04] text-[#c4cad8]",
            )}
          >
            <Sparkles className="size-3 text-[#9d8df2]" aria-hidden />
            <span>{xp} XP</span>
            {xpFlash && <span className="text-emerald-300">+10</span>}
          </div>
        </div>

        {/* Mode Tabs + Subject Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#0a0c13]/80 px-4 py-2.5 sm:px-5">
          <div role="tablist" aria-label="Preview study mode" className="inline-flex rounded-lg border border-white/[0.07] bg-[#121521] p-0.5">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[0.75rem] font-medium transition-all",
                    active
                      ? "bg-[#7c66dc]/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-[#7c66dc]/50"
                      : "text-[#8e96aa] hover:text-[#e2e5ef]",
                  )}
                >
                  <Icon className="hidden size-3.5 sm:block" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1" aria-label="Sample notebook topic">
            {DECKS.map((d, idx) => {
              const active = idx === deckIdx;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => selectDeck(idx)}
                  className={cn(
                    "mono rounded-md px-2 py-1 text-[0.6875rem] font-medium transition-colors",
                    active
                      ? "bg-white/[0.1] text-white ring-1 ring-white/[0.14]"
                      : "text-[#788094] hover:bg-white/[0.04] hover:text-[#b8bfd0]",
                  )}
                >
                  {d.subject}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Body */}
        <div className="p-4 sm:p-5">
          {tab === "quiz" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="mono inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold tracking-wider text-[#9d8df2] uppercase">
                  <span className="size-1.5 rounded-full bg-[#7c66dc]" aria-hidden />
                  Interactive Recall · {deckIdx + 1} / {DECKS.length}
                </span>
                <span className="mono truncate text-[0.6875rem] text-[#868da0]">{deck.sourceRef}</span>
              </div>

              <p className="mt-2.5 text-[1.0625rem] font-semibold leading-snug tracking-[-0.015em] text-[#f4f5f8] sm:text-[1.125rem]">
                {deck.question}
              </p>

              <div className="mt-4 space-y-2" role="group" aria-label="Answer choices">
                {deck.options.map((option, i) => {
                  const isPicked = picked === i;
                  const isRightOption = i === deck.correctIndex;
                  const showRight = answered && isRightOption;
                  const showWrong = answered && isPicked && !isRightOption;

                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => selectOption(i)}
                      className={cn(
                        "group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[0.875rem] font-medium transition-all duration-150",
                        showRight &&
                          "border-emerald-400/50 bg-emerald-500/[0.13] text-emerald-100 shadow-[inset_0_1px_0_rgba(16,185,129,0.22)]",
                        showWrong &&
                          "border-rose-400/50 bg-rose-500/[0.13] text-rose-100 shadow-[inset_0_1px_0_rgba(244,63,94,0.2)]",
                        !showRight &&
                          !showWrong &&
                          "border-white/[0.08] bg-[#141724]/90 text-[#e2e5ef] hover:border-[#7c66dc]/55 hover:bg-[#191d2e]",
                      )}
                    >
                      {showRight ? (
                        <span className="mono flex size-6 shrink-0 items-center justify-center rounded-md border border-emerald-400/60 bg-emerald-500/25 text-[0.75rem] font-semibold text-emerald-200">
                          <Check className="size-3.5" strokeWidth={2.75} aria-hidden />
                        </span>
                      ) : showWrong ? (
                        <span className="mono flex size-6 shrink-0 items-center justify-center rounded-md border border-rose-400/60 bg-rose-500/25 text-[0.75rem] font-semibold text-rose-200">
                          <X className="size-3.5" strokeWidth={2.75} aria-hidden />
                        </span>
                      ) : (
                        <kbd className="kbd mono flex size-6 shrink-0 items-center justify-center rounded-md border border-white/[0.14] bg-white/[0.05] p-0 text-[0.75rem] font-semibold text-[#989fb0] transition-colors group-hover:border-[#8d79e6]/60 group-hover:text-white">
                          {i + 1}
                        </kbd>
                      )}
                      <span className="flex-1 leading-snug">{option}</span>
                      {showRight && (
                        <span className="mono rounded-full bg-emerald-500/20 px-2 py-0.5 text-[0.6875rem] font-semibold text-emerald-300">
                          +10 XP
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Live Verdict / Interactive Prompt Bar */}
              <div className="mt-4">
                {answered ? (
                  <div
                    className={cn(
                      "rounded-xl border p-3.5 transition-all",
                      isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/[0.08]"
                        : "border-rose-500/30 bg-rose-500/[0.08]",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={cn(
                          "mono text-[0.75rem] font-semibold",
                          isCorrect ? "text-emerald-300" : "text-rose-300",
                        )}
                      >
                        {isCorrect ? "● Exact match · Next review scheduled in 4d" : "● Gap detected · Queued for immediate re-test"}
                      </span>
                      <button
                        type="button"
                        onClick={nextQuestion}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.14] bg-white/[0.08] px-2.5 py-1 text-[0.75rem] font-semibold text-white transition-colors hover:bg-white/[0.14]"
                      >
                        Try next question
                        <ArrowRight className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-[#c6ccd9]">{deck.rationale}</p>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
                    <span className="text-[0.75rem] text-[#989fb0]">
                      Click an answer above — generated directly from source notes
                    </span>
                    <button
                      type="button"
                      onClick={nextQuestion}
                      className="mono inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#a799f0] transition-colors hover:text-white"
                    >
                      Try next question
                      <ArrowRight className="size-3" aria-hidden />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "guide" && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="mono text-[0.6875rem] font-semibold tracking-wider text-emerald-300/90 uppercase">
                  {deck.guideSection}
                </span>
                <span className="mono rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[0.6875rem] text-[#8e96aa]">
                  {deck.sourceRef}
                </span>
              </div>

              <h3 className="mt-2 text-[1.0625rem] font-semibold tracking-[-0.015em] text-white">
                {deck.guideTitle}
              </h3>

              <p className="mt-2.5 rounded-xl border border-white/[0.07] bg-[#131623] p-3.5 text-[0.84375rem] leading-relaxed text-[#cfd4e2]">
                {deck.guideSummary.lead}
                <mark className="rounded bg-[#7c66dc]/28 px-1.5 py-0.5 font-medium text-[#e4ddff]">
                  {deck.guideSummary.highlightA}
                </mark>
                {deck.guideSummary.mid}
                <mark className="rounded bg-emerald-500/22 px-1.5 py-0.5 font-medium text-emerald-200">
                  {deck.guideSummary.highlightB}
                </mark>
                {deck.guideSummary.tail}
              </p>

              <div className="mt-3 space-y-2">
                <div className="mono text-[0.6875rem] font-semibold tracking-wider text-[#7d8599] uppercase">
                  Extracted Key Terms
                </div>
                {deck.keyTerms.map((kt) => (
                  <div
                    key={kt.term}
                    className="flex flex-col gap-0.5 rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2 sm:flex-row sm:items-baseline sm:gap-3"
                  >
                    <span className="mono shrink-0 text-[0.75rem] font-semibold text-[#b9aeff]">{kt.term}</span>
                    <span className="text-[0.8125rem] text-[#a3aab9]">{kt.def}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <span className="text-[0.75rem] text-[#848c9f]">Every section auto-links to recall cards</span>
                <button
                  type="button"
                  onClick={() => setTab("quiz")}
                  className="inline-flex items-center gap-1 text-[0.75rem] font-semibold text-[#a799f0] hover:text-white"
                >
                  Quiz this section
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              </div>
            </div>
          )}

          {tab === "srs" && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[0.6875rem] font-semibold tracking-wider text-sky-300 uppercase">
                  FSRS v5 SCHEDULER · ACTIVE CARD
                </span>
                <span className="mono text-[0.6875rem] text-[#848c9f]">
                  Stability S = {activeSchedule ? activeSchedule.stability.toFixed(1) : deck.flashcard.baseStabilityDays.toFixed(1)}d
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="group mt-2.5 block w-full rounded-xl border border-white/[0.1] bg-gradient-to-b from-[#171b2b] to-[#111420] p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all hover:border-[#7c66dc]/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono rounded bg-white/[0.06] px-2 py-0.5 text-[0.6875rem] text-[#9ea6b8]">
                    {flipped ? "ANSWER · GROUNDED IN NOTES" : "PROMPT · CLICK TO FLIP"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[0.75rem] font-medium text-[#9d8df2] group-hover:text-white">
                    <RotateCcw className="size-3" aria-hidden />
                    {flipped ? "Show prompt" : "Reveal answer"}
                  </span>
                </div>
                <p className="mt-3 min-h-[4.25rem] text-[0.9375rem] font-medium leading-relaxed text-[#f0f2f8]">
                  {flipped ? deck.flashcard.back : deck.flashcard.front}
                </p>
              </button>

              <div className="mt-3">
                <div className="flex items-center justify-between text-[0.75rem] text-[#8e96aa]">
                  <span>Grade recall to preview FSRS interval</span>
                  {activeSchedule && (
                    <span className="mono text-emerald-300">
                      Retrievability {activeSchedule.retrievability}%
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {deck.flashcard.intervals.map((slot, idx) => {
                    const selected = ratedIdx === idx;
                    return (
                      <button
                        key={slot.label}
                        type="button"
                        onClick={() => {
                          setFlipped(true);
                          setRatedIdx(idx);
                        }}
                        className={cn(
                          "flex flex-col items-center rounded-lg border py-2 transition-all",
                          selected
                            ? "border-[#7c66dc]/70 bg-[#7c66dc]/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
                            : "border-white/[0.08] bg-[#131622] text-[#a5adbe] hover:border-white/20 hover:text-white",
                        )}
                      >
                        <span className="text-[0.75rem] font-semibold">{slot.label}</span>
                        <span className="mono mt-0.5 text-[0.6875rem] text-[#9d8df2]">{slot.ivl}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </figure>
  );
}
