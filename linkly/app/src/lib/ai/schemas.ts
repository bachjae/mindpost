// Input/output contracts for every AI task. Shared by server routes and client.
import { z } from "zod";

const LinkTypeZ = z.enum([
  "causes", "leads_to", "produces", "requires", "increases", "decreases", "is_part_of", "is_a", "example_of", "used_for", "opposite_of", "similar_to",
]);

const MAX_NOTES = 60_000;
const notes = z.string().max(MAX_NOTES);
const short = z.string().max(2_000);

/** How hard the words may be: everyday words, a normal course, or the subject's own language. */
export const LEVELS = ["simple", "standard", "advanced"] as const;
/** How the student likes things explained ("mixed": whatever fits). */
export const STYLES = ["mixed", "compare", "example", "steps"] as const;
/** Another way to say the last reply. */
export const REPHRASE = ["simpler", "compare", "example", "steps"] as const;
/** What the app remembers about the student (lib/learner.ts). Every task that teaches or tests may be given it. */
const learner = z.string().max(1_200).default("");
const level = z.enum(LEVELS).default("standard");

// ---- extract: notes -> small concept maps ----
export const ExtractIn = z.object({ notes: z.string().min(20).max(MAX_NOTES), title: z.string().max(200).optional() });
export const ExtractOut = z.object({
  title: z.string(),
  subject: z.string(),
  maps: z
    .array(
      z.object({
        title: z.string(),
        concepts: z.array(z.object({ label: z.string(), description: z.string(), sourceQuote: z.string() })).min(2).max(15),
        // Proposed connections (new until the student explains them). Uses concept labels.
        links: z.array(z.object({ from: z.string(), to: z.string(), type: LinkTypeZ })).max(24),
      }),
    )
    .min(1)
    .max(8),
});

// ---- question: a link -> one Socratic question ----
export const LinkContext = z.object({
  source: z.object({ label: short, description: short.optional() }),
  target: z.object({ label: short, description: short.optional() }),
  type: LinkTypeZ,
  explanation: short.optional(),
});
const Depth = z.enum(["explain", "apply", "transfer"]);
export const QuestionIn = z.object({
  link: LinkContext,
  notes,
  depth: Depth.default("explain"),
  previous: z.array(short).max(8).default([]), // questions already asked about this link
  related: z.array(short).max(6).default([]), // other links in the map, for compare / what-if questions
  learner,
  level,
});
export const QuestionOut = z.object({ question: z.string() });

// ---- grade: an answer -> verdict + next hint step ----
export const GradeIn = z.object({
  mode: z.enum(["link", "myth"]),
  link: LinkContext.optional(),
  myth: z.object({ statement: short, correction: short }).optional(),
  question: short,
  answer: short,
  attempt: z.number().int().min(1).max(3), // real attempts so far, including this one
  mustReveal: z.boolean(), // last rung of the hint ladder
  depth: Depth.default("explain"),
  notes,
  recentWrong: z.array(z.object({ question: short, answer: short })).max(10),
  learner,
  level,
});
export const GradeOut = z.object({
  verdict: z.enum(["correct", "partial", "incorrect", "low_effort"]),
  excellent: z.boolean(),
  feedback: z.string(),
  followUp: z.string(), // next guiding question or bigger hint ("" when correct)
  reveal: z.object({ answer: z.string(), explanation: z.string(), checkQuestion: z.string() }).nullable(),
  misconception: z.object({ title: z.string(), statement: z.string(), correction: z.string() }).nullable(),
  sources: z.array(z.string()).max(3),
  outsideNotes: z.boolean(),
});

// ---- challenge: the student argues a proposed connection is wrong ----
export const ChallengeIn = z.object({ link: LinkContext, argument: short, notes });
export const ChallengeOut = z.object({
  verdict: z.enum(["remove", "keep"]), // remove = the student is right, the link doesn't hold
  feedback: z.string(),
  sources: z.array(z.string()).max(3),
  outsideNotes: z.boolean(),
});

// ---- visual: a detailed picture drawn by one of the app's engines (maths plot, geometry, map, textbook plate) ----
export const VISUAL_TYPES = ["none", "plate", "plot", "geometry", "map", "chart", "network", "circuit", "molecule", "atom", "punnett"] as const;
export const VISUAL_LINES = [
  "segment", "line", "ray", "polygon", "circle", "angle", "right_angle", "vector", "dashed",
  "area", "asymptote", "route", "territory",
  "edge", "arrow",
  "wire", "resistor", "battery", "cell", "bulb", "switch", "capacitor", "inductor", "diode", "led", "ammeter", "voltmeter", "ac_source", "ground",
] as const;
export const CIRCUIT_PARTS = ["wire", "resistor", "battery", "cell", "bulb", "switch", "capacitor", "inductor", "diode", "led", "ammeter", "voltmeter", "ac_source", "ground"] as const;
export const VisualZ = z.object({
  type: z.enum(VISUAL_TYPES),
  plate: z.string().default(""), // plate: which drawing (an id from the list in the prompt)
  // chart: bar, line, scatter, pie or histogram. network: graph, tree, layers or cycle.
  style: z.string().default(""),
  // molecule: a SMILES string. atom: an element symbol. punnett: a cross ("Aa x Aa"). plot: dy/dx for a slope field.
  formula: z.string().default(""),
  axes: z.array(z.string()).max(2).default([]), // plot and chart: [x axis title, y axis title]
  // plot: up to 4 functions of x, written as maths ("x^2 - 3x", "sin(x)", "e^(-x)")
  fns: z.array(z.object({ expr: z.string(), label: z.string(), detail: z.string().default("") })).max(4).default([]),
  x: z.array(z.number()).max(2).default([]), // plot: [min, max] of x; geometry: unused
  y: z.array(z.number()).max(2).default([]), // plot: [min, max] of y
  // Named points. plot: (x, y) on the axes. geometry: (x, y) on a 0-10 grid, y up. map: x = longitude, y = latitude.
  marks: z
    .array(
      z.object({
        label: z.string(),
        detail: z.string().default(""),
        x: z.number(),
        y: z.number(),
        when: z.string().default(""),
        series: z.string().default(""), // chart: which series; network: which layer
      }),
    )
    .max(24)
    .default([]),
  // Things drawn between marks. through = mark labels (or a function's label for area); range = numbers it needs;
  // points = [lon, lat, lon, lat, ...] for a territory outline.
  lines: z
    .array(
      z.object({
        kind: z.enum(VISUAL_LINES),
        through: z.array(z.string()).max(10).default([]),
        range: z.array(z.number()).max(2).default([]),
        points: z.array(z.number()).max(60).default([]),
        label: z.string().default(""),
        detail: z.string().default(""),
      }),
    )
    .max(24)
    .default([]),
  region: z.string().default(""), // map: world, europe, mediterranean, middle east, asia, east asia, south asia, africa, americas, north america, south america, oceania
  areas: z.array(z.object({ name: z.string(), detail: z.string().default("") })).max(16).default([]), // map: countries to shade, by modern name
});

// ---- diagram: a visual explanation drawn from a fixed set of templates ----
export const DIAGRAM_KINDS = ["process", "cycle", "cause_effect", "hierarchy", "compare", "timeline", "trend", "balance", "graph", "formula"] as const;
export const CURVE_SHAPES = ["rising", "falling", "peak", "valley", "flat", "s_curve", "exponential", "decay"] as const;
const Change = z.enum(["increases", "decreases", "none"]);
export const DiagramZ = z.object({
  kind: z.enum(DIAGRAM_KINDS),
  title: z.string(),
  caption: z.string(), // 1-2 sentences: the big idea the picture shows
  items: z
    .array(
      z.object({
        label: z.string(), // 1-4 words
        detail: z.string(), // 1 sentence: what it is and what it does here
        icon: z.string().default(""), // one plain word for a picture of this idea ("sun", "coin", "heart")
        parent: z.string(), // hierarchy: label of the parent ("" for the top)
        side: z.enum(["left", "right", "both"]), // compare / balance: which side
        when: z.string(), // timeline: date or stage name
        value: z.string(), // balance: the change or amount ("+$500"); trend: an example value
        row: z.number().int().min(0).max(12), // trend: grid row of an example (1 = top, 0 = not placed)
        col: z.number().int().min(0).max(20), // trend: grid column of an example (1 = left, 0 = not placed)
      }),
    )
    .min(2)
    .max(12),
  edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string(), why: z.string().default("") })).max(14), // cause_effect arrows; why = the reason in one short sentence
  sides: z.object({ left: z.string(), right: z.string() }), // compare: the two things compared
  relation: z.string(), // balance: what joins the two sides, e.g. "=" or "→"
  axes: z.object({ x: z.string(), y: z.string() }), // trend: what moving right / moving down means
  trends: z
    .array(z.object({ quantity: z.string(), across: Change, down: Change, why: z.string() }))
    .max(6), // trend: how each quantity changes moving right (across) and moving down
  // graph: the lines on the chart, by shape (axes.x / axes.y name the axes)
  curves: z.array(z.object({ name: z.string(), shape: z.enum(CURVE_SHAPES), why: z.string() })).max(4).default([]),
  // The model's call: a drawing of the real thing (its parts where they are) teaches this better than a template.
  draw: z.boolean().optional(),
  // A detailed picture from one of the app's engines, shown first when it is there.
  visual: VisualZ.optional(),
});

// ---- sketch: the AI composes a picture from simple shapes and the app's drawing library ----
export const SKETCH_COLORS = ["blue", "green", "yellow", "red", "purple", "orange", "brown", "grey", "white"] as const;
export const SketchIn = z.object({
  notes,
  title: z.string().max(200),
  concepts: z.array(z.object({ label: short, description: short.optional() })).min(1).max(15),
  links: z.array(short).max(24),
});
export const SketchOut = z.object({
  title: z.string(),
  caption: z.string(),
  background: z.enum(["sky", "paper", "night", "water", "lab"]).default("paper"),
  shapes: z
    .array(
      z.object({
        kind: z.enum(["picture", "circle", "box", "arrow", "line", "label", "path"]),
        x: z.number().min(0).max(100), // centre (or start of an arrow / line), 0-100 across
        y: z.number().min(0).max(100), // 0-100 down
        w: z.number().min(0).max(100).default(12), // width (pictures are square: w is the size)
        h: z.number().min(0).max(100).default(12),
        x2: z.number().min(0).max(100).default(0), // arrow / line: where it ends
        y2: z.number().min(0).max(100).default(0),
        color: z.enum(SKETCH_COLORS).default("blue"),
        text: z.string().default(""), // picture: one word for what to draw; others: the words to print
        about: z.string().default(""), // one sentence shown when the student taps it ("" = not tappable)
        // path: the model draws the outline itself, as x,y pairs on the 0-100 canvas ([x1, y1, x2, y2, ...])
        points: z.array(z.number().min(0).max(100)).max(48).optional(),
        closed: z.boolean().optional(), // path: join the last point to the first and fill it
      }),
    )
    .min(2)
    .max(32),
});
export const DiagramIn = z.object({
  notes,
  title: z.string().max(200),
  concepts: z.array(z.object({ label: short, description: short.optional() })).min(1).max(15),
  links: z.array(short).max(24), // "A causes B" statements
  focus: short.default(""), // a single link to explain, or "" for the whole map
  prefer: z.enum(["auto", ...DIAGRAM_KINDS]).default("auto"), // the student asked for this template
});

// ---- walkthrough: the tutor narrates a topic one connection at a time ----
export const WalkthroughIn = z.object({
  notes,
  title: z.string().max(200),
  concepts: z.array(z.object({ label: short, description: short.optional() })).max(15),
  links: z.array(z.object({ id: z.string().max(40), statement: short })).min(1).max(24),
  learner,
  level,
});
export const WalkthroughOut = z.object({
  intro: z.string(),
  steps: z.array(z.object({ id: z.string(), say: z.string() })).max(24),
  outro: z.string(),
});

// ---- chat: talk your notes through with the tutor ----
export const ChatIn = z.object({
  notes,
  messages: z.array(z.object({ role: z.enum(["student", "lin"]), text: z.string().max(4_000) })).min(1).max(40),
  realAttempts: z.number().int().min(0),
  allowReveal: z.boolean(),
  /**
   * "explain": answer, then check understanding. "guide": questions and hints only (Socratic).
   * "drill": the tutor asks, marks and pushes back. "challenge": the student's own claim or plan is put to the test.
   */
  mode: z.enum(["explain", "guide", "drill", "challenge"]).default("explain"),
  /** The reply will be read aloud: short sentences, no lists or symbols. */
  spoken: z.boolean().default(false),
  /** Guide mode: the question the student is working towards (equal to their last message when it is a new question). */
  goal: short.default(""),
  learner,
  level,
  style: z.enum(STYLES).default("mixed"),
  /** The last reply didn't land: say the same thing this way instead. */
  rephrase: z.enum(["", ...REPHRASE]).default(""),
});
export const ChatOut = z.object({
  // Filled first, so the model judges the student's last message before it writes the reply.
  assessment: z.object({
    right: z.array(z.string()).max(4), // what the student got right, in their own words
    missing: z.string(), // the next idea they still need ("" if none)
    wrong: z.string(), // a mistaken idea in their answer ("" if none)
  }),
  message: z.string(),
  kind: z.enum(["question", "hint", "reveal", "check", "praise", "nudge"]),
  countsAsAttempt: z.boolean(), // did the student's last message genuinely try?
  sources: z.array(z.string()).max(3),
  outsideNotes: z.boolean(),
  saveable: z.object({ label: z.string(), description: z.string() }).nullable(),
});

// ---- recap: the end of a conversation -> a card worth keeping ----
export const RecapIn = z.object({
  notes,
  title: z.string().max(200).default(""),
  messages: z.array(z.object({ role: z.enum(["student", "lin"]), text: z.string().max(4_000) })).min(1).max(40),
  avoid: z.array(short).max(60).default([]), // fronts the student already has
  level,
});
export const RecapOut = z.object({
  learned: z.array(z.string()).max(5), // ideas the student showed they understand, in plain sentences
  shaky: z.array(z.string()).max(5), // ideas they got wrong, guessed at or needed told
  cards: z.array(z.object({ front: z.string(), back: z.string() })).max(8), // fill-in-the-blank and why cards
  ask: z.array(z.string()).max(3), // questions worth taking to a teacher
  next: z.string(), // the one thing to do next time, as something they could type here
});

// ---- summary feedback (student writes first) ----
export const SummaryFeedbackIn = z.object({ notes, concepts: z.array(z.string().max(200)).max(120), summary: z.string().min(1).max(8_000) });
export const SummaryFeedbackOut = z.object({
  score: z.number().min(0).max(100),
  covered: z.array(z.string()),
  missing: z.array(z.string()),
  incorrect: z.array(z.string()),
  feedback: z.string(),
});

// ---- AI summary (unlocked after the student's attempt) ----
export const SummaryIn = z.object({ notes, title: z.string().max(200) });
export const SummaryOut = z.object({ summary: z.string() });

// ---- image (handwritten notes) -> text ----
export const TranscribeIn = z.object({
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"]),
  dataBase64: z.string().max(6_000_000),
});
export const TranscribeOut = z.object({ text: z.string() });

// ---- suggest links between imported flashcard concepts ----
export const SuggestIn = z.object({
  concepts: z.array(z.object({ id: z.string(), label: short, description: short.optional() })).min(2).max(15),
});
export const SuggestOut = z.object({
  links: z.array(z.object({ source: z.string(), target: z.string(), type: LinkTypeZ })).max(20),
});

// ---- explain: the student teaches a topic back (Feynman); find the gaps ----
export const ExplainIn = z.object({
  notes,
  topic: z.string().max(200),
  concepts: z.array(z.object({ label: short, description: short.optional() })).max(15),
  links: z.array(short).max(24), // "A causes B" statements the explanation should cover
  explanation: z.string().min(1).max(8_000),
  learner,
  level,
});
export const ExplainOut = z.object({
  score: z.number().min(0).max(100),
  covered: z.array(z.string()).max(12),
  missing: z.array(z.object({ idea: z.string(), fix: z.string() })).max(6), // fix = the idea explained in one sentence
  incorrect: z.array(z.object({ said: z.string(), fix: z.string() })).max(4),
  feedback: z.string(),
  followUp: z.string(), // one question aimed at the biggest gap ("" when nothing is missing)
});

// ---- exam: a mixed practice paper written from the notes ----
export const ExamIn = z.object({
  notes,
  title: z.string().max(200),
  topics: z
    .array(z.object({ title: z.string().max(200), concepts: z.array(z.object({ label: short, description: short.optional() })).max(15), links: z.array(short).max(24) }))
    .min(1)
    .max(8),
  count: z.number().int().min(3).max(20),
  weak: z.array(short).max(10).default([]), // ideas the student keeps getting wrong: ask more about these
  avoid: z.array(z.string().max(600)).max(20).default([]), // the last paper's questions, so a new paper is new
  learner,
  level,
});
export const ExamOut = z.object({
  questions: z
    .array(
      z.object({
        type: z.enum(["choice", "short"]),
        topic: z.string(),
        prompt: z.string(),
        options: z.array(z.string()).max(4), // choice: exactly 4; short: []
        answer: z.number().int().min(0).max(3), // choice: index of the right option; short: 0
        model: z.string(), // the right answer in 1-2 sentences, shown when marking
      }),
    )
    .min(1)
    .max(20),
});

// ---- mark: grade the written answers of a practice paper in one go ----
export const MarkIn = z.object({
  notes,
  items: z.array(z.object({ prompt: short, model: short, answer: short })).min(1).max(20),
  learner,
  level,
});
export const MarkOut = z.object({
  results: z.array(z.object({ score: z.number().min(0).max(1), feedback: z.string() })).max(20),
});

// ---- generate: a topic or question (no notes) -> study notes + flashcards ----
export const GENERATE_LEVELS = ["intro", "course", "deep"] as const;
export const GenerateIn = z.object({
  topic: z.string().trim().min(3).max(500),
  level: z.enum(GENERATE_LEVELS).default("course"),
  /** How plain the words should be. */
  reading: level,
});
export const GenerateOut = z.object({
  title: z.string(),
  subject: z.string(),
  notes: z.string(), // study notes written for the student; they feed "extract" like the student's own notes
});

// ---- flashcards: notes -> question/answer cards (a separate step, so every card comes from the notes) ----
const Card = z.object({ front: z.string(), back: z.string() });
export const FlashcardsIn = z.object({
  notes: z.string().min(20).max(MAX_NOTES),
  title: z.string().max(200).default(""),
  count: z.number().int().min(3).max(30).default(12),
  avoid: z.array(short).max(60).default([]), // fronts the student already has
  learner,
  level,
});
export const FlashcardsOut = z.object({ flashcards: z.array(Card).min(1).max(30) });

// ---- notes: any source (lecture transcript, rough notes, slides) -> a study guide the student learns from ----
export const SOURCE_KINDS = ["notes", "transcript", "slides"] as const;
export const NotesIn = z.object({
  source: z.string().min(20).max(MAX_NOTES),
  /** What the source is: the student's own notes, spoken words written down, or slide text. */
  kind: z.enum(SOURCE_KINDS).default("notes"),
  title: z.string().max(200).default(""),
  /**
   * Long sources are written up a part at a time: which part this is, and the headings written so far.
   * n = 0 names the finished set: "source" is then its outline, and "guide" comes back as the one-paragraph overview.
   */
  part: z.object({ n: z.number().int().min(0), of: z.number().int().min(1), before: z.array(z.string().max(200)).max(40).default([]) }).optional(),
  /** "terms": the source is a finished guide that lacks its key terms; only the "## Key terms" section comes back. */
  want: z.enum(["notes", "terms"]).default("notes"),
  level,
});
export const NotesOut = z.object({
  title: z.string(),
  subject: z.string(),
  guide: z.string(), // Markdown in the shape lib/studyGuide.ts reads
});

// ---- quiz: multiple-choice questions from the notes, kept on the notebook and played in the feed ----
export const QuizIn = z.object({
  notes: z.string().min(20).max(MAX_NOTES),
  title: z.string().max(200).default(""),
  count: z.number().int().min(3).max(12).default(8),
  avoid: z.array(short).max(60).default([]), // questions the student already has
  learner,
  level,
});
export const QuizOut = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        options: z.array(z.string()).min(2).max(4),
        answer: z.number().int().min(0).max(3), // index of the right option
        why: z.string(), // one sentence: why that option is right
      }),
    )
    .min(1)
    .max(12),
});

export const TASKS = {
  notes: { in: NotesIn, out: NotesOut },
  quiz: { in: QuizIn, out: QuizOut },
  extract: { in: ExtractIn, out: ExtractOut },
  question: { in: QuestionIn, out: QuestionOut },
  challenge: { in: ChallengeIn, out: ChallengeOut },
  diagram: { in: DiagramIn, out: DiagramZ },
  sketch: { in: SketchIn, out: SketchOut },
  walkthrough: { in: WalkthroughIn, out: WalkthroughOut },
  grade: { in: GradeIn, out: GradeOut },
  chat: { in: ChatIn, out: ChatOut },
  summaryFeedback: { in: SummaryFeedbackIn, out: SummaryFeedbackOut },
  summary: { in: SummaryIn, out: SummaryOut },
  transcribe: { in: TranscribeIn, out: TranscribeOut },
  suggest: { in: SuggestIn, out: SuggestOut },
  explain: { in: ExplainIn, out: ExplainOut },
  exam: { in: ExamIn, out: ExamOut },
  mark: { in: MarkIn, out: MarkOut },
  generate: { in: GenerateIn, out: GenerateOut },
  flashcards: { in: FlashcardsIn, out: FlashcardsOut },
  recap: { in: RecapIn, out: RecapOut },
} as const;

export type Level = (typeof LEVELS)[number];
export type Style = (typeof STYLES)[number];
export type Rephrase = (typeof REPHRASE)[number];
export type ChatMode = NonNullable<z.input<typeof ChatIn>["mode"]>;
export type Task = keyof typeof TASKS;
export type Diagram = z.infer<typeof DiagramZ>;
export type Visual = z.infer<typeof VisualZ>;
export type Sketch = z.infer<typeof SketchOut>;
export type Walkthrough = z.infer<typeof WalkthroughOut>;
/** What callers send (fields with defaults are optional). */
export type TaskIn<T extends Task> = z.input<(typeof TASKS)[T]["in"]>;
export type TaskOut<T extends Task> = z.infer<(typeof TASKS)[T]["out"]>;
