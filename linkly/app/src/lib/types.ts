// Core data model. A notebook is stored as one JSON document (local or cloud).
import type { Diagram, Sketch, Walkthrough } from "./ai/schemas";
export type { Diagram, Sketch, Walkthrough };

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
  /** Lin's reason from the notes for a link it drew. Backs the grading and the reveal. */
  reason?: string;
  /** "ghost" = drawn by Lin, not yet explained by the student. Missing = a real link. */
  status?: "ghost" | "real";
  card: StoredCard | null; // null = never quizzed
  history: ReviewEvent[]; // last 12
  /** Questions Lin already asked about this link (last 8), so it doesn't repeat itself. */
  asked?: string[];
  /** Diagram Lin drew as a hint for this link (kept so it isn't redrawn). */
  hintDiagram?: Diagram;
  createdAt: string;
}

export function isGhost(link: Pick<LinkRecord, "status">): boolean {
  return link.status === "ghost";
}

/** How deep Lin's question goes: explain the link → apply it → reason about what-ifs. */
export type QuestionDepth = "explain" | "apply" | "transfer";

export interface SuggestedLink {
  source: string;
  target: string;
  type: LinkType;
  why?: string;
}

export interface ConceptMap {
  id: string;
  title: string;
  concepts: Concept[];
  links: LinkRecord[];
  suggestions?: SuggestedLink[]; // legacy: older flashcard imports. Turned into ghost links on load.
  /** Lin's visual lesson for this map (big-picture diagram + narrated walkthrough). */
  lesson?: Lesson;
}

export interface Lesson {
  diagram?: Diagram;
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

export type SourceKind = "text" | "pdf" | "slides" | "speech" | "image" | "quizlet" | "anki" | "share";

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
  /** Index into the metro line colors; assigned once so every notebook keeps a distinct color. */
  lineColor?: number;
}

export interface DayStats {
  reviews: number;
  correct: number;
  starsLit: number;
  mythsBusted: number;
}

export interface Profile {
  ageConfirmed: boolean; // 13 or older
  onboarded: boolean;
  streak: number;
  longestStreak: number;
  lastStudyDay: string | null; // YYYY-MM-DD (local)
  days: Record<string, DayStats>; // last ~60 days
  emailNudges: boolean;
  displayName?: string;
  /** Max new links to learn per day (keeps reviews from piling up). */
  dailyNew?: number;
  /** Last study length picked on the Study button, in minutes. */
  sessionMinutes?: 5 | 15 | 25;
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
  /** A picture Lin shows with this message. */
  diagram?: Diagram;
}

/** A grammatical "why" question for a link, used when the AI is unavailable. */
export function whyQuestion(a: string, type: LinkType, b: string): string {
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
    increases: `Why does more ${a} mean more ${b}?`,
    decreases: `Why does more ${a} mean less ${b}?`,
  };
  return q[type];
}
