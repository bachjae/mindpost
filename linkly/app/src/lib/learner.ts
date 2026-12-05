// What the app knows about how well the student knows each idea, and the short note about it that goes to the
// tutor. Everything here is worked out from the notebook itself: nothing is stored apart from it.
import { conceptMastery, daysUntilExam, isDue, linkMastery } from "./srs";
import { parseGuide } from "./studyGuide";
import { maskTerm, termGroups } from "./pop";
import type { ExplainResult, Level, Notebook, Profile, Recap, Rephrase, StoredCard, Style } from "./types";
import type { TaskIn } from "./ai/schemas";

export type IdeaLevel = "weak" | "learning" | "known" | "new";

export interface Idea {
  label: string;
  level: IdeaLevel;
  /** 0..1 over everything that tests this idea. */
  score: number;
  /** How many connections, cards and questions have tested it. */
  tested: number;
  /** A mix-up about it is still open. */
  mixedUp?: boolean;
  mapId?: string;
}

export const IDEA_LABEL: Record<IdeaLevel, string> = { weak: "Shaky", learning: "Getting there", known: "Known", new: "Not tested yet" };

const KNOWN = 0.6;
const WEAK = 0.35;

/** A memory that isn't holding: just missed, or missed more than once and still short-lived. */
function slipping(card: StoredCard): boolean {
  return card.stability < 1 || (card.lapses >= 2 && card.stability < 7);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (s: string) => s.replace(/\s*\([^)]*\)/g, "").replace(/^the\s+/i, "").trim();

function tester(label: string): (text: string) => boolean {
  const name = bare(label);
  if (name.length < 2) return () => false;
  const re = new RegExp(`(^|[^a-z0-9])${name.split(/\s+/).map(esc).join("\\s+")}(?:e?s)?(?![a-z0-9])`, "i");
  return (text) => re.test(text);
}

const cache = new WeakMap<Notebook, { at: number; ideas: Idea[] }>();

/**
 * Every idea in the notebook (the diagrams' ideas and the key terms) and how well it is known, from everything
 * that tests it: its connections, and the flashcards and questions that name it. Weakest first.
 */
export function ideasOf(nb: Notebook, now = new Date()): Idea[] {
  const hit = cache.get(nb);
  if (hit && Math.abs(hit.at - now.getTime()) < 60_000) return hit.ideas;

  const found = new Map<string, { label: string; mapId?: string; ids: Set<string> }>();
  for (const m of nb.maps)
    for (const c of m.concepts) {
      const key = bare(c.label).toLowerCase();
      if (!key) continue;
      const had = found.get(key);
      if (had) had.ids.add(c.id);
      else found.set(key, { label: c.label, mapId: m.id, ids: new Set([c.id]) });
    }
  if (nb.guide)
    for (const t of parseGuide(nb.guide).terms.slice(0, 60)) {
      const key = bare(t.term).toLowerCase();
      if (key && !found.has(key)) found.set(key, { label: t.term, ids: new Set() });
    }

  const cards = (nb.flashcards ?? []).filter((c) => c.card?.last_review);
  const quiz = (nb.quiz ?? []).filter((q) => q.card?.last_review);
  const myths = nb.myths.filter((m) => m.status === "active");
  const ideas: Idea[] = [];
  for (const f of found.values()) {
    const names = tester(f.label);
    const scores: number[] = [];
    let bad = 0;
    for (const m of nb.maps)
      for (const c of m.concepts) {
        if (!f.ids.has(c.id)) continue;
        const tested = m.links.filter((l) => (l.source === c.id || l.target === c.id) && l.card?.last_review);
        if (!tested.length) continue;
        scores.push(conceptMastery(m, c.id, now));
        if (tested.some((l) => slipping(l.card!))) bad++;
      }
    for (const c of cards)
      if (names(c.front) || (c.front.includes("__") && names(c.back))) {
        scores.push(linkMastery(c, now));
        if (slipping(c.card!)) bad++;
      }
    for (const q of quiz)
      if (names(q.question) || names(q.options[q.answer] ?? "")) {
        scores.push(linkMastery(q, now));
        if (slipping(q.card!)) bad++;
      }
    const mixedUp = myths.some((m) => m.conceptIds.some((id) => f.ids.has(id)) || names(m.title));
    const tested = scores.length;
    const score = tested ? scores.reduce((a, b) => a + b, 0) / tested : 0;
    const level: IdeaLevel = mixedUp ? "weak" : !tested ? "new" : score < WEAK || bad * 2 >= tested ? "weak" : score >= KNOWN && !bad ? "known" : "learning";
    ideas.push({ label: f.label, level, score, tested, ...(mixedUp ? { mixedUp } : {}), ...(f.mapId ? { mapId: f.mapId } : {}) });
  }
  const order: Record<IdeaLevel, number> = { weak: 0, learning: 1, new: 2, known: 3 };
  ideas.sort((a, b) => order[a.level] - order[b.level] || a.score - b.score || a.label.localeCompare(b.label));
  cache.set(nb, { at: now.getTime(), ideas });
  return ideas;
}

export interface IdeaCounts {
  total: number;
  known: number;
  learning: number;
  weak: number;
  fresh: number;
}

export function ideaCounts(nb: Notebook, now = new Date()): IdeaCounts {
  const ideas = ideasOf(nb, now);
  const n = (l: IdeaLevel) => ideas.filter((i) => i.level === l).length;
  return { total: ideas.length, known: n("known"), learning: n("learning"), weak: n("weak"), fresh: n("new") };
}

/** One short line about where the student stands ("3 shaky", "4 of 18 ideas known"), or "" before anything is tested. */
export function standing(nb: Notebook, now = new Date()): string {
  const c = ideaCounts(nb, now);
  if (!c.total || c.fresh === c.total) return "";
  if (c.known) return `${c.known} of ${c.total} ideas known`;
  return c.weak ? `${c.weak} shaky ${c.weak === 1 ? "idea" : "ideas"}` : `${c.learning} of ${c.total} ideas started`;
}

/** The ideas to work on, worst first. */
export function weakIdeas(nb: Notebook, max = 6, now = new Date()): string[] {
  return ideasOf(nb, now)
    .filter((i) => i.level === "weak")
    .slice(0, max)
    .map((i) => i.label);
}

const REPHRASE_WORDS: Record<Rephrase, string> = { simpler: "plainer words", compare: "everyday comparisons", example: "worked examples", steps: "step-by-step explanations" };

/** What they ask for most, once they have asked often enough for it to mean something. */
export function leaning(p: Pick<Profile, "asked">): Rephrase | null {
  const sorted = (Object.entries(p.asked ?? {}) as [Rephrase, number][]).sort((a, b) => b[1] - a[1]);
  const [top, second] = sorted;
  return top && top[1] >= 3 && top[1] > (second?.[1] ?? 0) ? top[0] : null;
}

/** The short note about the student that goes with a request to the AI (at most ~900 characters). */
export function learnerNote(nb: Notebook, profile: Pick<Profile, "asked">, now = new Date()): string {
  const ideas = ideasOf(nb, now);
  const of = (l: IdeaLevel, max: number) =>
    ideas
      .filter((i) => i.level === l)
      .slice(0, max)
      .map((i) => i.label);
  const lines: string[] = [];
  const list = (name: string, xs: string[]) => {
    if (xs.length) lines.push(`${name}: ${xs.join("; ")}.`);
  };
  list("Weak", of("weak", 6));
  list("Knows well", [...ideas].reverse().filter((i) => i.level === "known").slice(0, 5).map((i) => i.label));
  list("Open mix-ups", nb.myths.filter((m) => m.status === "active").slice(-3).map((m) => `"${m.statement.slice(0, 90)}"`));
  const gaps = nb.maps
    .filter((m) => m.explain)
    .sort((a, b) => b.explain!.at.localeCompare(a.explain!.at))
    .slice(0, 1)
    .flatMap((m) => m.explain!.missing.slice(0, 3).map((x) => x.idea));
  list("Left out when explaining", gaps);
  list("Lost marks on in the last practice exam", (nb.exams?.at(-1)?.weak ?? []).slice(0, 4));
  list("Shaky at the end of the last talk", (nb.recaps?.at(-1)?.shaky ?? []).slice(0, 3).map((x) => x.slice(0, 110).replace(/[.]$/, "")));
  const lean = leaning(profile);
  if (lean) lines.push(`Often asks for ${REPHRASE_WORDS[lean]}.`);
  const days = daysUntilExam(nb, now);
  if (days !== null && days >= 0 && days <= 45) lines.push(days === 0 ? "Exam is today." : `Exam in ${days} ${days === 1 ? "day" : "days"}.`);
  let out = "";
  for (const l of lines) if (out.length + l.length + 1 <= 900) out = out ? `${out} ${l}` : l;
  return out;
}

/** The learner fields for a request (leave out what a task doesn't take). */
export function learnerFor(nb: Notebook, profile: Profile): { learner: string; level: Level } {
  return { learner: learnerNote(nb, profile), level: profile.level ?? "standard" };
}

/** How Talk should explain: what they chose in Settings, else what they keep asking for. */
export function styleFor(profile: Profile): Style {
  if (profile.style && profile.style !== "mixed") return profile.style;
  const lean = leaning(profile);
  return lean && lean !== "simpler" ? lean : "mixed";
}

/** Keep a takeaway on the notebook (the last 8). */
export function addRecap(nb: Notebook, r: Recap): Notebook {
  return { ...nb, recaps: [...(nb.recaps ?? []).filter((x) => x.at !== r.at), r].slice(-8) };
}

/** The takeaway of an explain-back: no AI needed, the marking already says what stuck and what didn't. */
export function explainRecap(r: ExplainResult, topic: string): Recap {
  const cards = [
    ...r.incorrect.map((x) => ({ front: `True or false, and why: ${x.said.replace(/[.]$/, "")}?`, back: `False. ${x.fix}` })),
    ...r.missing.map((x) => {
      const gap = maskTerm(x.fix, x.idea);
      // A gap in the sentence when the idea is named in it; otherwise the idea is the question.
      return gap !== x.fix && (gap.match(/____/g) ?? []).length === 1 ? { front: gap, back: x.idea } : { front: `${topic}: where does "${x.idea}" come in?`, back: x.fix };
    }),
  ];
  return {
    at: r.at,
    from: "explain",
    learned: r.covered.slice(0, 5),
    shaky: [...r.incorrect.map((x) => x.fix), ...r.missing.map((x) => x.idea)].slice(0, 5),
    cards: cards.slice(0, 8),
    ask: [],
    next: r.missing[0] ? `Drill me on ${r.missing[0].idea}` : `Drill me on ${topic}`,
  };
}

/** What a recap task needs from a conversation. */
export function recapInput(nb: Notebook, notes: string, messages: { role: "student" | "lin"; text: string }[], profile: Profile): TaskIn<"recap"> {
  return {
    notes,
    title: nb.title.slice(0, 200),
    messages: messages.slice(-40).map((m) => ({ role: m.role, text: m.text.slice(0, 4000) })),
    avoid: (nb.flashcards ?? []).slice(-60).map((c) => c.front.slice(0, 300)),
    level: profile.level ?? "standard",
  };
}

/** How many cards, questions and connections come due on each of the next days (today holds everything overdue). */
export function dueByDay(nb: Notebook, days: number, now = new Date()): number[] {
  const out = Array.from({ length: days }, () => 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const put = (card: StoredCard | null) => {
    if (!card) return;
    if (isDue(card, now)) return void out[0]++;
    const d = new Date(card.due);
    const at = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - today) / 86_400_000);
    if (at >= 0 && at < days) out[at]++;
  };
  // One term asked several ways counts once, on the day its first way comes due (as Practise counts it).
  for (const ways of termGroups(nb)) {
    const cards = ways.map((w) => w.card).filter((c): c is StoredCard => !!c);
    if (cards.length) put(cards.reduce((a, b) => (new Date(a.due) <= new Date(b.due) ? a : b)));
  }
  for (const m of nb.maps) for (const l of m.links) if (l.status !== "ghost") put(l.card);
  for (const m of nb.myths) if (m.status === "active") put(m.card);
  return out;
}
