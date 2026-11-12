// Note conversion for the small on-device model. One big "read everything and return maps + links"
// prompt is too much for a 2B model (it drops the links), so it runs as small focused steps:
// split the notes into sections, then for each section 1) list the ideas, 2) link them.
import { z } from "zod";
import { PERSONA } from "../prompts";
import { extractJson, conform } from "../json";
import type { TaskIn, TaskOut } from "../schemas";
import { LINK_TYPES, type LinkType } from "../../types";
import { findQuote, guessTitle, isJunkLabel, noteSentences, sameLabel, splitSections, studyText } from "../../notes";

/** Ask the model one question; returns its raw text. */
export type Ask = (system: string, user: string, maxTokens: number) => Promise<string>;

const ConceptsOut = z.object({
  title: z.string(),
  subject: z.string(),
  concepts: z.array(z.object({ label: z.string(), description: z.string() })).max(14),
});
const LinksOut = z.object({
  links: z.array(z.object({ from: z.string(), to: z.string(), type: z.string(), why: z.string() })).max(24),
});

const CONCEPTS_PROMPT = `${PERSONA}

TASK: Read the student's notes and list the key concepts they must understand.
A concept is a thing, process, quantity or idea the notes actually explain (e.g. "Glycolysis", "Proton gradient", "Supply").
NEVER list: the title of the notes, a course, chapter, lecture or slide name or number, a teacher, a date, homework,
a bare heading, or filler words ("Overview", "Summary", "Example", "Stages", "Step 1").
- label: 1-4 words, a noun phrase, worded as in the notes. No duplicates.
- description: one plain sentence saying what it is or does, using only the notes.
- List 6 to 10 concepts (fewer only if the notes are very short). Cover the whole text, not just the start.
- title: the topic of these notes in 2-5 words (not the course code). subject: the school subject.
Reply with one JSON object only, on one line. Example for notes about the water cycle:
{"title":"The water cycle","subject":"Earth science","concepts":[{"label":"Evaporation","description":"The sun heats water and turns it into vapor that rises."},{"label":"Condensation","description":"Rising vapor cools into droplets that form clouds."}]}`;

const TYPE_GUIDE = `causes (A makes B happen), leads_to (A comes before or results in B), produces (A makes or releases B), requires (A needs B),
increases (more A means more B), decreases (more A means less B), is_part_of (A is a piece or stage of B), is_a (A is a kind of B),
example_of (A is an example of B), used_for (A is used to do B), opposite_of, similar_to`;

const LINKS_PROMPT = `${PERSONA}

TASK: You get the student's notes and the list of concepts found in them. Say how the concepts connect.
Each link joins two DIFFERENT concepts: copy "from" and "to" exactly from the list. Only if an important idea from the notes
is missing from the list may you use it too (1-3 words, worded as in the notes).
type is one of: ${TYPE_GUIDE}.
Read "<from> <type> <to>" as a sentence: it must be true according to the notes. Get the direction right (the cause is "from").
why: the reason, in one short sentence (max 25 words) taken from the notes. No reason in the notes = leave the link out.
Prefer cause → effect, step → next step and part → whole links between specific ideas. Do not connect everything to one main topic.
Give one link for almost every concept (about as many links as concepts). Never repeat a pair.
type must be copied from the list above, never another word. Each link has exactly these four fields: from, to, type, why.
Reply with one JSON object only, on one line. Example for notes about the water cycle:
{"links":[{"from":"Sun","to":"Evaporation","type":"causes","why":"The sun heats water and turns it into vapor."},{"from":"Condensation","to":"Clouds","type":"produces","why":"Cooling vapor turns into droplets that form clouds."},{"from":"Precipitation","to":"Clouds","type":"requires","why":"Rain falls only when cloud droplets grow heavy."}]}`;

const TYPE_IDS = new Set<string>(LINK_TYPES.map((t) => t.id));

/** Small models like to invent their own verbs. Map the common ones onto the app's link types. */
const TYPE_SYNONYMS: Record<string, LinkType> = {
  cause: "causes", triggers: "causes", drives: "causes", results_in: "leads_to", leads: "leads_to", becomes: "leads_to", precedes: "leads_to",
  followed_by: "leads_to", converts_to: "leads_to", turns_into: "leads_to", enters: "leads_to", feeds: "leads_to", feeds_into: "leads_to",
  produce: "produces", makes: "produces", creates: "produces", releases: "produces", generates: "produces", forms: "produces", builds: "produces",
  yields: "produces", regenerates: "produces", require: "requires", needs: "requires", uses: "requires", depends_on: "requires", powered_by: "requires",
  increase: "increases", raises: "increases", decrease: "decreases", lowers: "decreases", reduces: "decreases", part_of: "is_part_of",
  occurs_in: "is_part_of", happens_in: "is_part_of", located_in: "is_part_of", contains: "is_part_of", type_of: "is_a", kind_of: "is_a", is_type_of: "is_a",
  is_example_of: "example_of", example: "example_of", is_used_for: "used_for", used_by: "used_for", powers: "used_for", enables: "used_for",
  opposite: "opposite_of", contrasts_with: "opposite_of", similar: "similar_to", like: "similar_to",
};
/** These read backwards: "A contains B" means B is part of A. */
const REVERSED = new Set(["contains", "powered_by", "used_by"]);

const VERBS: Partial<Record<LinkType, RegExp>> = {
  requires: /\b(uses?|needs?|requires?|depends? on|relies on)\b/i,
  produces: /\b(makes?|produces?|releases?|forms?|builds?|creates?|generates?|yields?)\b/i,
  causes: /\b(causes?|triggers?|drives?|leads? to|results? in)\b/i,
  leads_to: /\b(leads? to|results? in|becomes?|turns? into|is converted into|enters?)\b/i,
};

/**
 * Catch a link drawn backwards: if the reason says "ATP synthase uses the proton gradient" but the
 * link reads "Proton gradient requires ATP synthase", flip it. Only acts when the reason is unambiguous.
 */
export function fixDirection<L extends { from: string; to: string; type: string; why: string }>(l: L): L {
  const why = l.why.toLowerCase();
  // Passive ("X is used by Y") puts the doer after the verb; active puts it before.
  const passive = /\b(?:is|are|was|were|gets?)\s+(?:used|needed|required|made|produced|released|formed|built|created|generated|caused|triggered|driven)\s+by\b/.exec(why);
  const m = passive ?? VERBS[l.type as LinkType]?.exec(why);
  if (!m || !VERBS[l.type as LinkType]) return l;
  const head = (label: string) => label.toLowerCase().split(/\s+/).filter((w) => w.length > 2).slice(-1)[0] ?? label.toLowerCase();
  const before = why.slice(0, m.index);
  const after = why.slice(m.index + m[0].length);
  const doer = head(l.from);
  const other = head(l.to);
  const [doerSide, otherSide] = passive ? [after, before] : [before, after];
  // Flip only when the reason clearly has them the other way round.
  if (doerSide.includes(other) && !doerSide.includes(doer) && otherSide.includes(doer) && !otherSide.includes(other)) return { ...l, from: l.to, to: l.from };
  return l;
}

function normalizeType(raw: string): { type: string; flip: boolean } {
  const t = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (TYPE_IDS.has(t)) return { type: t, flip: false };
  return { type: TYPE_SYNONYMS[t] ?? "", flip: REVERSED.has(t) };
}

function parse<T>(schema: z.ZodType<T>, text: string): T {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  return schema.parse(conform(json, extractJson(text)));
}

async function askJson<T>(ask: Ask, schema: z.ZodType<T>, system: string, user: string, maxTokens: number): Promise<T> {
  const first = await ask(system, user, maxTokens);
  try {
    return parse(schema, first);
  } catch {
    // One more go: small models sometimes cut the JSON short or wrap it in chatter.
    return parse(schema, await ask(system, `${user}\n\nReply with the JSON object only. Keep it short and complete.`, maxTokens));
  }
}

export type ExtractProgress = (done: number, total: number, label: string) => void;

/** Notes → concept maps with links, in small steps. `ask` is the model. */
export async function extractInSteps(input: TaskIn<"extract">, ask: Ask, onProgress?: ExtractProgress): Promise<TaskOut<"extract">> {
  const text = studyText(input.notes) || input.notes;
  const sections = splitSections(text).slice(0, 8);
  const total = sections.length * 2;
  const maps: TaskOut<"extract">["maps"] = [];
  let title = "";
  let subject = "";
  for (let i = 0; i < sections.length; i++) {
    const notes = sections[i];
    const part = sections.length > 1 ? ` (part ${i + 1} of ${sections.length})` : "";
    onProgress?.(i * 2, total, `Finding the key ideas${part}…`);
    let found: z.infer<typeof ConceptsOut>;
    try {
      found = await askJson(ask, ConceptsOut, CONCEPTS_PROMPT, `NOTES:\n${notes}`, 900);
    } catch (e) {
      if (sections.length === 1) throw e;
      continue; // one unreadable section shouldn't sink the whole notebook
    }
    const concepts = found.concepts.filter((c) => c.label.trim());
    if (concepts.length < 2) continue;
    if (!title) title = found.title;
    if (!subject) subject = found.subject;
    onProgress?.(i * 2 + 1, total, `Working out how they connect${part}…`);
    let links: TaskOut<"extract">["maps"][number]["links"] = [];
    try {
      const out = await askJson(
        ask,
        LinksOut,
        LINKS_PROMPT,
        `NOTES:\n${notes}\n\nCONCEPTS:\n${concepts.map((c) => `- ${c.label}`).join("\n")}`,
        1100,
      );
      links = out.links
        .map((l) => {
          const { type, flip } = normalizeType(l.type);
          return fixDirection({ from: flip ? l.to : l.from, to: flip ? l.from : l.to, type, why: l.why });
        })
        .filter((l) => l.type && l.from.trim() && l.to.trim()) as typeof links;
    } catch {
      /* a map without Lin's links still works: the student can draw their own */
    }
    // The model sometimes links to an idea it forgot to list ("Glycolysis produces ATP"). If that idea
    // really is in the notes, it joins the map; otherwise the link is dropped later.
    const sents = noteSentences(notes);
    const all = concepts.map((c) => ({ ...c, sourceQuote: "" }));
    for (const l of links) {
      for (const label of [l.from, l.to]) {
        const name = label.trim();
        if (all.length >= 12 || !name || name.split(/\s+/).length > 4 || isJunkLabel(name) || all.some((c) => sameLabel(c.label, name))) continue;
        const quote = findQuote(notes, name, sents);
        if (quote) all.push({ label: name, description: sents.find((x) => x.startsWith(quote)) ?? quote, sourceQuote: quote });
      }
    }
    maps.push({ title: found.title || `Part ${i + 1}`, concepts: all, links });
  }
  onProgress?.(total, total, "Almost there…");
  if (!maps.length) throw new Error("Lin couldn't find clear ideas in these notes. Try adding a bit more detail.");
  return { title: input.title || guessTitle(input.notes) || title || "My notes", subject: subject || "General", maps };
}
