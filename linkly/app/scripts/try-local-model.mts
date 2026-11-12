// Manual check: run Linkly's real prompts through the on-device model in Node (CPU).
//   npx tsx scripts/try-local-model.mts extract [notes.txt]
// Uses the same model, prompts and JSON repair as the browser. Downloads the model on first run.
import { readFileSync } from "node:fs";
import { AutoProcessor, Gemma4ForConditionalGeneration, env } from "@huggingface/transformers";
import { systemText, userText, maxTokensFor } from "../src/lib/ai/prompt";
import { parseTaskOutput } from "../src/lib/ai/json";
import { fixOutput } from "../src/lib/ai/fixups";
import type { Task } from "../src/lib/ai/schemas";
import { SAMPLES } from "../src/lib/samples";
import { extractInSteps } from "../src/lib/ai/local/extract";
import { mapsFromExtract } from "../src/lib/notebook";

if (process.env.HF_CACHE) env.cacheDir = process.env.HF_CACHE;
const MODEL = process.env.LOCAL_MODEL || "onnx-community/gemma-4-E2B-it-ONNX";
const task = (process.argv[2] || "extract") as Task;
const file = process.argv[3];

const processor = await AutoProcessor.from_pretrained(MODEL);
const model = await Gemma4ForConditionalGeneration.from_pretrained(MODEL, { dtype: (process.env.DTYPE || "q4") as never, device: "cpu" });

async function ask(system: string, user: string, max: number): Promise<string> {
  const messages = [
    { role: "system", content: system },
    { role: "user", content: [{ type: "text", text: user }] },
  ];
  const prompt = processor.apply_chat_template(messages as never, { enable_thinking: false, add_generation_prompt: true } as never);
  const inputs = await processor(prompt, null, null, { add_special_tokens: false });
  const n = inputs.input_ids.dims.at(-1);
  const t = Date.now();
  const out = (await model.generate({ ...inputs, max_new_tokens: max, do_sample: false })) as { dims: number[]; slice: (...a: unknown[]) => unknown };
  const text = processor.batch_decode(out.slice(null, [n, null]) as never, { skip_special_tokens: true })[0];
  console.error(`[${n} prompt tokens, ${out.dims.at(-1)! - n} new tokens, ${((Date.now() - t) / 1000).toFixed(0)}s]`);
  if (process.env.RAW) console.error(text);
  return text;
}

const notes = file ? readFileSync(file, "utf8") : SAMPLES[0].notes;
const inputs: Partial<Record<Task, unknown>> = {
  extract: { notes },
  tidy: { transcript: notes },
  summary: { notes, title: "Notes" },
};
if ((task as string) === "all") {
  const link = {
    source: { label: "Electron transport chain", description: "Moves electrons down a chain in the inner mitochondrial membrane, pumping protons." },
    target: { label: "Proton gradient", description: "Built up by the electron transport chain to power ATP synthase." },
    type: "produces",
    reason: "Electrons move down the chain and pump protons across the membrane.",
  };
  const q = "How does the electron transport chain produce a proton gradient?";
  const concepts = ["Glycolysis", "Krebs cycle", "Electron transport chain", "Proton gradient", "ATP synthase", "Fermentation"].map((label) => ({ label }));
  const cases: [Task, unknown][] = [
    ["question", { link, notes, depth: "explain" }],
    ["question", { link, notes, depth: "apply", previous: [q] }],
    ["grade", { mode: "link", link, question: q, answer: "The electrons moving along the chain give energy to pump protons across the membrane so they pile up on one side", attempt: 1, mustReveal: false, notes, recentWrong: [] }],
    ["grade", { mode: "link", link, question: q, answer: "because oxygen makes glucose into protons", attempt: 1, mustReveal: false, notes, recentWrong: [] }],
    ["grade", { mode: "link", link, question: q, answer: "the chain is made of protons", attempt: 3, mustReveal: true, notes, recentWrong: [] }],
    ["grade", { mode: "link", link, question: q, answer: "idk", attempt: 1, mustReveal: false, notes, recentWrong: [] }],
    ["challenge", { link, argument: "These are not related because protons are in the nucleus", notes }],
    ["chat", { notes, messages: [{ role: "student", text: "Why do we need oxygen to make ATP?" }], realAttempts: 0, allowReveal: false }],
    ["diagram", { notes, title: "Cell respiration", concepts, links: ["Glycolysis leads to Krebs cycle", "Electron transport chain produces Proton gradient", "ATP synthase requires Proton gradient"] }],
    ["walkthrough", { notes, title: "Cell respiration", concepts, links: [{ id: "a1", statement: "Electron transport chain produces Proton gradient" }, { id: "b2", statement: "ATP synthase requires Proton gradient" }] }],
    ["summary", { notes, title: "Cell respiration" }],
    ["summaryFeedback", { notes, concepts: concepts.map((c) => c.label), summary: "Cells break glucose in glycolysis then the krebs cycle and make ATP with oxygen." }],
    ["tidy", { transcript: "okay so um today we're talking about uh cell respiration right so basically the cell takes glucose and um it splits it in glycolysis that's in the cytoplasm you get two ATP two ATP and then uh the pyruvate goes into the the mitochondria for the krebs cycle okay and that gives off carbon dioxide" }],
  ];
  let ok = 0;
  const only = process.env.ONLY?.split(",");
  for (const [t, inp] of cases) {
    if (only && !only.includes(t)) continue;
    const raw = await ask(systemText(t), userText(t, inp as never), maxTokensFor(t));
    try {
      console.log(`\n### ${t} OK\n` + JSON.stringify(fixOutput(t, inp as never, parseTaskOutput(t, raw))));
      ok++;
    } catch (e) {
      console.log(`\n### ${t} FAILED: ${(e as Error).message}\n${raw}`);
    }
  }
  console.log(`\n${ok}/${cases.length} parsed`);
  process.exit(0);
}
const input = process.env.INPUT ? JSON.parse(process.env.INPUT) : inputs[task];
if (!input) throw new Error(`Give INPUT='{"…"}' for task ${task}`);
if (task === "extract" && !process.env.ONE_SHOT) {
  const out = await extractInSteps(input as never, ask, (d, t, l) => console.error(`${d}/${t} ${l}`));
  console.log(`TITLE: ${out.title}   SUBJECT: ${out.subject}`);
  for (const m of mapsFromExtract(out, (input as { notes: string }).notes)) {
    console.log(`\nMAP: ${m.title}`);
    const name = (id: string) => m.concepts.find((c) => c.id === id)?.label;
    for (const c of m.concepts) console.log(`  • ${c.label}: ${c.description}   «${c.sourceQuote}»`);
    for (const l of m.links) console.log(`  → ${name(l.source)} ${l.type} ${name(l.target)}   (${l.reason ?? ""})`);
  }
  process.exit(0);
}
const raw = await ask(systemText(task), userText(task, input as never), maxTokensFor(task));
console.log(raw);
try {
  console.log("\nPARSED OK:\n" + JSON.stringify(parseTaskOutput(task, raw), null, 1));
} catch (e) {
  console.log("\nPARSE FAILED:", (e as Error).message);
}
