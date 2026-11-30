// Tries the real prompts on a real model through Ollama and writes what came back to eval-out/, with a score.
// Not part of `npm test` (it needs a model and takes minutes). Run:
//   OLLAMA_MODEL=qwen3:1.7b npx vitest run --config vitest.eval.config.mts
// EVAL=notes,quiz,cards picks what to try (default: all); EVAL_SOURCE=lecture,rough,tidy picks the sources.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { guideWith } from "@/lib/ai/client";
import { usableCard, usableQuestion } from "@/lib/ai/json";
import { ollamaModel, runOllama } from "@/lib/ai/ollama";
import { cardsFromGuide, guideProblems, guideSource, parseGuide } from "@/lib/studyGuide";
import { LECTURE, LECTURE_FACTS, LECTURE_NOISE, ROUGH_NOTES, TIDY_NOTES } from "./sources";

const OUT = join(__dirname, "..", "..", "eval-out");
mkdirSync(OUT, { recursive: true });
const tag = ollamaModel().replace(/[^\w.-]+/g, "_");
const want = (process.env.EVAL ?? "notes,quiz,cards").split(",");
const sources = (process.env.EVAL_SOURCE ?? "lecture,rough,tidy").split(",");
const save = (name: string, text: string) => writeFileSync(join(OUT, `${tag}-${name}`), text);
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

const SOURCES = {
  lecture: { text: LECTURE, kind: "transcript" as const },
  rough: { text: ROUGH_NOTES, kind: "notes" as const },
  tidy: { text: TIDY_NOTES, kind: "notes" as const },
};

const guides = new Map<string, string>();

describe(`notes on ${ollamaModel()}`, () => {
  for (const name of sources as (keyof typeof SOURCES)[]) {
    const src = SOURCES[name];
    it.runIf(want.includes("notes"))(`writes a study guide from the ${name} source`, async () => {
      const t0 = Date.now();
      // The same steps the app takes (parts, then a second look for what was left out), at the on-device part size.
      let calls = 0;
      const out = await guideWith((input) => (calls++, runOllama("notes", input)), src.text, src.kind, "", Number(process.env.EVAL_PART) || 4500);
      const secs = Math.round((Date.now() - t0) / 1000);
      const g = parseGuide(out.guide);
      const report = [
        `# ${out.title} (${out.subject})  [${secs}s, ${calls} calls, ${words(src.text)} source words -> ${words(out.guide)} words]`,
        `sections: ${g.sections.map((s) => s.heading).join(" | ")}`,
        `terms: ${g.terms.length}  checks: ${g.checks.length}  short: ${g.short ? "yes" : "NO"}  cards: ${cardsFromGuide(out.guide).length}`,
        `problems: ${guideProblems(out.guide, words(src.text)).join("; ") || "none"}`,
      ];
      if (name === "lecture") {
        const kept = LECTURE_FACTS.filter(([, re]) => re.test(out.guide));
        report.push(`facts kept: ${kept.length}/${LECTURE_FACTS.length}  missing: ${LECTURE_FACTS.filter(([, re]) => !re.test(out.guide)).map(([n]) => n).join("; ") || "none"}`);
        report.push(`noise kept: ${LECTURE_NOISE.test(out.guide) ? "YES" : "no"}`);
      }
      save(`notes-${name}.md`, `${report.join("\n")}\n\n---\n\n${out.guide}\n`);
      console.log(report.join("\n"));
      guides.set(name, out.guide);
      expect(g.sections.length).toBeGreaterThan(0);
    });
  }
});

describe(`practice material on ${ollamaModel()}`, () => {
  for (const name of sources as (keyof typeof SOURCES)[]) {
    const text = () => (guides.has(name) ? guideSource(guides.get(name)!) : SOURCES[name].text);
    it.runIf(want.includes("quiz"))(`writes quiz questions (${name})`, async () => {
      const t0 = Date.now();
      const out = await runOllama("quiz", { notes: text(), title: name, count: 6 });
      const good = out.questions.filter((q) => usableQuestion(q) && q.options.length === 4);
      const positions = new Set(good.map((q) => q.answer)).size;
      const report = `quiz ${name}: ${good.length}/${out.questions.length} usable, answer positions used: ${positions}  [${Math.round((Date.now() - t0) / 1000)}s]`;
      save(`quiz-${name}.md`, `${report}\n\n${out.questions.map((q, i) => `${i + 1}. ${q.question}\n${q.options.map((o, k) => `   ${k === q.answer ? "*" : " "} ${"ABCD"[k]}. ${o}`).join("\n")}\n   why: ${q.why}`).join("\n\n")}\n`);
      console.log(report);
      expect(good.length).toBeGreaterThan(0);
    });
    it.runIf(want.includes("cards"))(`writes flashcards (${name})`, async () => {
      const t0 = Date.now();
      const out = await runOllama("flashcards", { notes: text(), title: name, count: 8 });
      const good = out.flashcards.filter(usableCard);
      const report = `cards ${name}: ${good.length}/${out.flashcards.length} usable  [${Math.round((Date.now() - t0) / 1000)}s]`;
      save(`cards-${name}.md`, `${report}\n\n${out.flashcards.map((c) => `Q: ${c.front}\nA: ${c.back}`).join("\n\n")}\n`);
      console.log(report);
      expect(good.length).toBeGreaterThan(0);
    });
  }
});
