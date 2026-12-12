// Core data model. A notebook is stored as one JSON document (local or cloud).
import type { Diagram, Level, Rephrase, Sketch, Style, Visual, Walkthrough } from "./ai/schemas";
import type { EarnDay, EarnSettings } from "./earn";
export type { Diagram, Level, Rephrase, Sketch, Style, Visual, Walkthrough };

export type LinkType =
  | "causes"
  | "leads_to"
  | "produces"
  | "requires"
  | "increases" // more A means more B (trends: as A goes up, B goes up)
  | "decreases" // more A means less B
  | "is_part_of"
  | "is_a"
  | "example_of"
  | "used_for"
  | "opposite_of"
  | "similar_to";

export const LINK_TYPES: { id: LinkType; label: string; verb: string; hint?: string }[] = [
  { id: "causes", label: "causes", verb: "causes" },
  { id: "leads_to", label: "leads to", verb: "leads to" },
  { id: "produces", label: "produces", verb: "produces" },
  { id: "requires", label: "requires", verb: "requires" },
  { id: "increases", label: "increases", verb: "increases", hint: "More of the first means more of the second" },
  { id: "decreases", label: "decreases", verb: "decreases", hint: "More of the first means less of the second" },
  { id: "is_part_of", label: "is part of", verb: "is part of" },
  { id: "is_a", label: "is a type of", verb: "is a type of" },
  { id: "example_of", label: "is an example of", verb: "is an example of" },
  { id: "used_for", label: "is used for", verb: "is used for" },
  { id: "opposite_of", label: "is the opposite of", verb: "is the opposite of" },
  { id: "similar_to", label: "is similar to", verb: "is similar to" },
];

/**
 * A concept label as it reads in the middle of a sentence: "Condensation" becomes "condensation" and "The water cycle"
 * becomes "the water cycle". Acronyms and names keep their capitals; with the notes at hand, a label the notes only ever
 * write with a capital mid-sentence (a name) is left alone.
 */
/** "Term: what it means": a definition line, which says nothing about a whole picture. */
export const definitionLine = (x: string) => /^[^:]{1,40}:\s/.test(x.trim());

/** Names that start the terms they're in ("Calvin cycle", "Golgi apparatus", "Punnett square"): they keep their capital. */
const EPONYM = new Set(
  "calvin krebs golgi mendel mendelian darwin darwinian newtonian kepler boyle hooke bernoulli doppler pythagoras pythagorean avogadro hess faraday lenz maxwell planck bohr heisenberg schrödinger schrodinger einstein hubble mohs richter celsius fahrenheit archimedes broca wernicke pavlov pavlovian piaget maslow freud freudian keynes keynesian marx marxist arrhenius nernst gibbs haber markovnikov hund pauli rutherford dalton mendeleev bunsen petri punnett schwann purkinje langerhans henle bowman malpighian eustachian fallopian hodgkin alzheimer parkinson huntington euclid euclidean cartesian gaussian fibonacci euler fourier hamiltonian lagrangian coriolis wegener mohorovicic lewis bronsted kirchhoff snell rydberg chargaff okazaki michaelis venn erlenmeyer geiger higgs pareto turing boolean bayes bayesian poisson laplace riemann cauchy leibniz descartes".split(
    " ",
  ),
);

/**
 * A name-led term ("Calvin cycle", "Golgi apparatus", "Doppler effect") reads with "the" mid-sentence:
 * "What is the Calvin cycle?". Adjective names ("Mendelian genetics"), possessives ("Hooke's law"),
 * diseases and single words ("Darwin") are left as they are.
 */
function named(l: string): string {
  const words = l.split(/\s+/);
  if (words.length < 2 || !words.slice(1).every((w) => /^[a-z]/.test(w))) return l;
  const first = words[0];
  if (/['’]s$/.test(first) || /(ian|ean|ist|ic|ine)$/i.test(first)) return l;
  if (/^(alzheimer|parkinson|huntington|hodgkin|crohn|down|tourette|asperger)$/i.test(first)) return l;
  return `the ${l}`;
}

export function inSentence(label: string, notes?: string): string {
  const l = label.trim();
  if (!/^[A-Z][a-z]/.test(l)) return l;
  const lower = l.charAt(0).toLowerCase() + l.slice(1);
  if (/^the /i.test(l)) return lower;
  // The first word is the only one lowered: "Calvin's", "Hardy-Weinberg" are read by their name part.
  const word = l.split(/\s+/)[0].replace(/['’]s$/, "");
  if (EPONYM.has(word.split("-")[0].toLowerCase()) || /^[A-Z][a-z]+-[A-Z]/.test(word)) return named(l);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (notes) {
    const text = notes.replace(/\*\*|__/g, "");
    if (new RegExp(`(^|[^\\w])${esc(lower)}(?![\\w])`).test(text)) return lower;
    if (new RegExp(`[a-z,;:] ${esc(l)}(?![\\w])`).test(text)) return l;
    // "In the Calvin cycle ..." with the label written "Calvin cycle in stroma": the first word, capitalised mid-sentence
    // on a line and never written in lower case, is a name. A capital at the start of a line or sentence says nothing.
    if (new RegExp(`[a-z,;][ \\t]+${esc(word)}(?![\\w])`).test(text) && !new RegExp(`(^|[^\\w])${esc(word.toLowerCase())}(?![\\w])`).test(text)) return named(l);
  }
  // "Krebs Cycle", "New York": more than one capital word reads as a name.
  if (
    l
      .split(/\s+/)
      .slice(1)
      .some((w) => /^[A-Z][a-z]/.test(w))
  )
    return l;
  // Possessive names like "Newton's law" keep their capital.
  if (/^[A-Z][a-z]+['’]s\b/.test(l)) return l;
  return lower;
}

export function linkVerb(type: LinkType): string {
  return LINK_TYPES.find((t) => t.id === type)?.verb ?? type;
}

/** FSRS card with dates serialized as ISO strings. */
export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy

export interface ReviewEvent {
  at: string;
  rating: Rating;
  hintsUsed: number;
  revealed: boolean;
}

export interface Concept {
  id: string;
  label: string;
  description?: string;
  sourceQuote?: string;
  x: number;
  y: number;
}

export interface LinkRecord {
  id: string;
  source: string; // concept id
  target: string; // concept id
  type: LinkType;
  explanation?: string;
  /** "ghost" = proposed by the app, not yet explained by the student. Missing = a real link. */
  status?: "ghost" | "real";
  card: StoredCard | null; // null = never quizzed
  history: ReviewEvent[]; // last 12
  /** Questions already asked about this link (last 8), so they don't repeat. */
  asked?: string[];
  /** Diagram drawn as a hint for this link (kept so it isn't redrawn). */
  hintDiagram?: Diagram;
  createdAt: string;
}

export function isGhost(link: Pick<LinkRecord, "status">): boolean {
  return link.status === "ghost";
}

/** How deep the question goes: explain the link → apply it → reason about what-ifs. */
export type QuestionDepth = "explain" | "apply" | "transfer";

export interface SuggestedLink {
  source: string;
  target: string;
  type: LinkType;
}

export interface ConceptMap {
  id: string;
  title: string;
  concepts: Concept[];
  links: LinkRecord[];
  suggestions?: SuggestedLink[]; // legacy: older flashcard imports. Turned into ghost links on load.
  /** The drawn version of this topic (diagram + narrated walkthrough). */
  lesson?: Lesson;
  /** Last time the student explained this topic back from memory. */
  explain?: ExplainResult;
}

export interface ExplainResult {
  at: string;
  text: string;
  score: number;
  covered: string[];
  missing: { idea: string; fix: string }[];
  incorrect: { said: string; fix: string }[];
  feedback: string;
  followUp: string;
}

export interface ExamResult {
  at: string;
  score: number; // points earned
  total: number; // questions
  seconds: number;
  weak: string[]; // topics that lost points
}

export interface Lesson {
  diagram?: Diagram;
  /** The ideas the diagram was drawn from (see diagramStamp); when they change it is drawn again. */
  diagramFor?: string;
  /** A picture the AI composed for this topic (used when no ready-made illustration fits). */
  sketch?: Sketch;
  walk?: Walkthrough;
  createdAt: string;
}

export interface Myth {
  id: string;
  title: string; // short name, e.g. "Heat = temperature"
  statement: string; // the wrong belief, in the student's voice
  correction: string;
  conceptIds: string[];
  mapId?: string;
  status: "active" | "busted";
  bustCount: number;
  card: StoredCard | null;
  createdAt: string;
}

export type SourceKind = "text" | "pdf" | "slides" | "speech" | "audio" | "image" | "quizlet" | "anki" | "share" | "topic" | "youtube";

/** A plain question/answer flashcard (e.g. from an AI study set), scheduled with FSRS. */
export interface StudyCard {
  id: string;
  front: string;
  back: string;
  card: StoredCard | null; // null = never reviewed
  createdAt: string;
}

/** A multiple-choice question written from the notes, scheduled like a flashcard. */
export interface QuizCard {
  id: string;
  question: string;
  options: string[];
  /** Position of the right option. */
  answer: number;
  /** One sentence: why that option is right. */
  why: string;
  card: StoredCard | null; // null = never answered
  createdAt: string;
}

/** Study material still to be made for a notebook (made in the background after the notes are written). */
export type Pending = "maps" | "cards" | "quiz";

export interface SourceInfo {
  id: string;
  kind: SourceKind;
  name: string;
  chars: number;
  addedAt: string;
}

export interface SummaryState {
  studentText: string;
  feedback?: {
    score: number;
    covered: string[];
    missing: string[];
    incorrect: string[];
    feedback: string;
  };
  aiSummary?: string;
  unlockedAt?: string;
}

/** What to keep from a talk or an explain-back: what stuck, what didn't, and what to do next. */
export interface Recap {
  at: string;
  from: "talk" | "explain";
  learned: string[];
  shaky: string[];
  cards: { front: string; back: string }[];
  ask: string[];
  next: string;
  /** The cards have been added to the notebook. */
  kept?: boolean;
}

export interface WrongAnswer {
  at: string;
  linkId: string;
  question: string;
  answer: string;
}

export interface Notebook {
  id: string;
  title: string;
  subject?: string;
  createdAt: string;
  updatedAt: string;
  notes: string; // combined source text, used for grounding
  sources: SourceInfo[];
  maps: ConceptMap[];
  myths: Myth[];
  summary?: SummaryState;
  wrongAnswers: WrongAnswer[]; // last 20, used to spot misconception patterns
  isDemo?: boolean;
  /** Exam day (YYYY-MM-DD, local). Paces new links and pulls reviews in before it. */
  examDate?: string;
  /** Legacy (color index from the old design). Unused. */
  lineColor?: number;
  /** Past practice exams, newest last (kept: 8). */
  exams?: ExamResult[];
  /** The conversation on the Talk tab (last 40 messages). */
  talk?: ChatMessage[];
  /** Flashcards that sit beside the maps (AI study sets). */
  flashcards?: StudyCard[];
  /**
   * The study guide Mindpost wrote from the source (Markdown, see lib/studyGuide.ts): what the student reads and
   * studies from. "notes" keeps the source as it came in (the transcript, the pasted text).
   */
  guide?: string;
  /** Multiple-choice questions written from the notes. */
  quiz?: QuizCard[];
  /** What is still being made for this notebook. */
  pending?: Pending[];
  /** Takeaways from talks and explain-backs, newest last (kept: 8). */
  recaps?: Recap[];
}

export interface DayStats {
  reviews: number;
  correct: number;
  starsLit: number;
  mythsBusted: number;
  /** Points earned that day. */
  xp?: number;
}

/** A way of studying, for "what works best for you" (lib/methods.ts). */
export type StudyMethod = "questions" | "typing" | "cards" | "truefalse" | "recall" | "match" | "explain";

export interface Profile {
  ageConfirmed: boolean; // 13+ during beta
  onboarded: boolean;
  streak: number;
  longestStreak: number;
  lastStudyDay: string | null; // YYYY-MM-DD (local)
  days: Record<string, DayStats>; // last ~60 days
  emailNudges: boolean;
  displayName?: string;
  /** Max new links to learn per day (keeps reviews from piling up). */
  dailyNew?: number;
  /** Legacy: study length from the old design. Unused. */
  sessionMinutes?: 5 | 15 | 25;
  /** Read the tutor's replies aloud on the Talk tab. Default on. */
  speakReplies?: boolean;
  /** Which speech-to-text engine dictation uses. Default: a model on this device. */
  dictation?: "whisper" | "browser";
  /** Which on-device speech model: picked by the device, or chosen in Settings. */
  speechModel?: "auto" | "fast" | "accurate" | "best";
  /** How replies and lessons are read aloud: a natural voice on this device (Kokoro), or the device's own voices. */
  readVoice?: "natural" | "device";
  /** Which natural voice. */
  readVoiceId?: "af_heart" | "af_bella" | "bf_emma" | "am_michael";
  /** Scroll guard: apps the student wants to be nudged about (ids from lib/guard.ts or custom names). */
  distractingApps?: string[];
  /** Scroll guard: local times ("HH:MM") for reminders. Whether pushes are on is per device. */
  scrollTimes?: string[];
  /** Earned scroll time: lock the distracting apps until today's reviews are done, and earn minutes by studying (lib/earn.ts). */
  earn?: Partial<EarnSettings>;
  /** Earned scroll time: today's bank (minutes earned and spent). */
  earnDay?: EarnDay;
  /** Answers on a later day, by the method last used on the item: how many, and how many right. */
  methods?: Partial<Record<StudyMethod, { n: number; ok: number }>>;
  /** The method last used on each item, and the day. The most recent few hundred. */
  lastMethod?: Record<string, [StudyMethod, string]>;
  /** Points earned by studying (see lib/xp.ts). */
  xp?: number;
  /** Sounds and vibration on answers. Default on. */
  effects?: boolean;
  /** Pop quiz: a question from the notes that appears while using the app. Default "some" (every few minutes). */
  popQuiz?: "off" | "some" | "often";
  /** How plain the words should be, in notes and from the tutor. Default "standard". */
  level?: Level;
  /** How the student likes things explained. Default "mixed". */
  style?: Style;
  /** How often they asked for each other way of saying it (the tutor leans towards what they ask for). */
  asked?: Partial<Record<Rephrase, number>>;
}

export const DEFAULT_DAILY_NEW = 10;

export const DEFAULT_PROFILE: Profile = {
  ageConfirmed: false,
  onboarded: false,
  streak: 0,
  longestStreak: 0,
  lastStudyDay: null,
  days: {},
  emailNudges: false,
};

export interface ChatMessage {
  role: "student" | "lin";
  text: string;
  sources?: string[];
  outsideNotes?: boolean;
  kind?: "question" | "hint" | "reveal" | "check" | "praise" | "nudge";
  saveable?: { label: string; description: string };
  /** A diagram shown with this message. */
  diagram?: Diagram;
  /** The takeaway card that ended this stretch of talk. Not part of the conversation itself. */
  recap?: Recap;
}

/** A grammatical "why" question for a link, used when the AI is unavailable. */
export function whyQuestion(label1: string, type: LinkType, label2: string, notes?: string): string {
  const a = inSentence(label1, notes);
  const b = inSentence(label2, notes);
  const bare = (x: string) => x.replace(/^the /, "");
  const q: Record<LinkType, string> = {
    causes: `Why does ${a} cause ${b}?`,
    leads_to: `How does ${a} lead to ${b}?`,
    produces: `How does ${a} produce ${b}?`,
    requires: `Why does ${a} need ${b}?`,
    is_part_of: `Why is ${a} part of ${b}? What role does it play?`,
    is_a: `What makes ${a} a type of ${b}?`,
    example_of: `Why is ${a} an example of ${b}?`,
    used_for: `How is ${a} used for ${b}?`,
    opposite_of: `In what way is ${a} the opposite of ${b}?`,
    similar_to: `How is ${a} similar to ${b}, and how is it different?`,
    increases: `Why does more ${bare(a)} mean more ${bare(b)}?`,
    decreases: `Why does more ${bare(a)} mean less ${bare(b)}?`,
  };
  return q[type];
}
