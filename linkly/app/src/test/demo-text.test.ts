// Every sentence the demo AI writes for the sample notes, checked for the slips a reader notices:
// leftovers like "undefined", doubled spaces or stops, and verbs that don't agree with the idea.
import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { mapsFromExtract } from "@/lib/notebook";
import { linkStatement } from "@/lib/lesson";
import { isPlural } from "@/lib/types";
import { NOTES } from "./fixtures/study-notes";

function problems(text: string): string[] {
  const out: string[] = [];
  if (/\b(undefined|null|NaN)\b|\[object/.test(text)) out.push("leftover value");
  if (/ {2,}/.test(text.replace(/\n/g, " ").trim())) out.push("double space");
  if (/\.\.(?!\.)|\s[.,?]|,,|\?\./.test(text)) out.push("stray punctuation");
  // "How does ribosomes", "What is mitochondria", "How do photosynthesis".
  for (const m of text.matchAll(/\b(does|do|is|are)\s+(?:the\s+)?([A-Za-z][\w-]*(?:\s+[A-Za-z][\w-]*){0,3}?)\s+(produce|need|cause|lead|part|used|similar|play|matter|an?|the opposite)\b/g)) {
    const [, verb, subject] = m;
    if (/^(more|a rise|it|they|this|these|that)$/i.test(subject)) continue;
    const plural = isPlural(subject);
    if ((verb === "does" || verb === "is") && plural) out.push(`"${verb} ${subject}"`);
    if ((verb === "do" || verb === "are") && !plural) out.push(`"${verb} ${subject}"`);
  }
  // "Plants requires glucose", "The Calvin cycle need ATP".
  for (const m of text.matchAll(/(?:^|[.?!]\s+)((?:The\s+)?[A-Z][\w-]*(?:\s+[a-z][\w-]*){0,2})\s+(produces?|requires?|needs?|causes?|leads?|makes?)\b/g)) {
    const [, subject, verb] = m;
    if (/^(What|Why|How|Which|Who|Name|Pick|Give|In|Your|It|They|These|This)\b/.test(subject)) continue;
    const plural = isPlural(subject);
    if (plural === /s$/.test(verb)) out.push(`"${subject} ${verb}"`);
  }
  return out;
}

it("the checker catches the slips it looks for", () => {
  expect(problems("How does ribosomes produce proteins?")).not.toEqual([]);
  expect(problems("Plants requires glucose.")).not.toEqual([]);
  expect(problems("What is undefined?")).not.toEqual([]);
  expect(problems("How do ribosomes produce proteins? Plants need glucose. The Calvin cycle needs ATP.")).toEqual([]);
});

describe("demo AI text has no visible slips", () => {
  for (const key of Object.keys(NOTES) as (keyof typeof NOTES)[]) {
    it(key, async () => {
      const notes = NOTES[key];
      const texts: string[] = [];
      const ex = await runMock("extract", { notes });
      const maps = mapsFromExtract(ex);
      for (const m of maps) {
        texts.push(m.title, ...m.concepts.map((c) => c.description ?? ""));
        for (const l of m.links) {
          const s = m.concepts.find((c) => c.id === l.source)!, t = m.concepts.find((c) => c.id === l.target)!;
          for (const depth of ["explain", "apply", "transfer"] as const) {
            const q = await runMock("question", { link: { source: { label: s.label }, target: { label: t.label }, type: l.type }, notes, depth });
            texts.push(q.question);
          }
        }
        const d = await runMock("diagram", { notes, title: m.title, concepts: m.concepts.map((c) => ({ label: c.label, description: c.description })), links: m.links.map((l) => linkStatement(m, l)) });
        texts.push(d.caption, ...d.items.map((i) => i.detail));
      }
      const cards = await runMock("flashcards", { notes, title: ex.title, count: 30 });
      for (const c of cards.flashcards) texts.push(c.front, c.back);
      for (const q of ["What is the main idea?", `What caused ${ex.title}?`, "What are the parts?", "What does it do?"]) {
        const r = await runMock("chat", { notes, messages: [{ role: "student", text: q }], realAttempts: 0, allowReveal: true });
        texts.push(r.message);
      }
      const found = texts.flatMap((t) => problems(t).map((p) => `${p} in: ${t.slice(0, 120)}`));
      expect(found).toEqual([]);
    });
  }
});
