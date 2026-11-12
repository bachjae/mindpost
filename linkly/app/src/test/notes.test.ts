import { describe, expect, it } from "vitest";
import { cleanNotes, findQuote, guessTitle, isAdminLine, isCourseHeading, isJunkLabel, quoteInNotes, sameLabel, splitSections, studyText } from "@/lib/notes";
import { mapsFromExtract } from "@/lib/notebook";
import { runMock } from "@/lib/ai/mock";
import { extractInSteps, fixDirection } from "@/lib/ai/local/extract";
import { fixOutput, isLowEffort } from "@/lib/ai/fixups";
import { isSilent, joinTranscripts, splitAudio, toMono16k } from "@/lib/ai/local/audio";
import type { TaskIn, TaskOut } from "@/lib/ai/schemas";

const CELL = `BIO 101 - Lecture 7: Cell Respiration
Prof. Martinez, Oct 12

Cellular respiration is how cells turn glucose into usable energy called ATP. It happens in three stages.

Glycolysis happens in the cytoplasm. One glucose molecule is split into two pyruvate molecules. This makes 2 ATP and 2 NADH and does not need oxygen.

The Krebs cycle (citric acid cycle) happens in the mitochondrial matrix. Pyruvate is first converted into acetyl-CoA, which enters the cycle.

The electron transport chain sits in the inner mitochondrial membrane. NADH and FADH2 drop off electrons, which move down the chain and pump protons across the membrane. This builds a proton gradient.

ATP synthase uses the proton gradient to make about 32 ATP.

Homework: read chapter 9, problems 1-12 due Friday.`;

describe("notes helpers", () => {
  it("tells class admin from the subject", () => {
    expect(isAdminLine("Homework: read chapter 9, problems 1-12 due Friday.")).toBe(true);
    expect(isAdminLine("Prof. Martinez, Oct 12")).toBe(true);
    expect(isAdminLine("Oct 12")).toBe(true);
    expect(isAdminLine("Glycolysis happens in the cytoplasm.")).toBe(false);
    expect(isCourseHeading("BIO 101 - Lecture 7: Cell Respiration")).toBe(true);
    expect(isCourseHeading("Chapter 4")).toBe(true);
    expect(isCourseHeading("The Krebs cycle happens in the mitochondrial matrix.")).toBe(false);
  });

  it("never treats titles, teachers, dates or filler as ideas", () => {
    for (const junk of ["BIO 101", "Lecture 7", "Prof Martinez", "Homework", "Oct 12", "Friday", "Overview", "Chapter 9", "Summary", "Step 1"]) expect(isJunkLabel(junk), junk).toBe(true);
    for (const real of ["Glycolysis", "Sun", "May", "Proton gradient", "ATP", "Supply"]) expect(isJunkLabel(real), real).toBe(false);
  });

  it("finds the topic in a title line", () => {
    expect(guessTitle(CELL)).toBe("Cell Respiration");
    expect(guessTitle("Water Cycle\nEvaporation: the sun heats water.")).toBe("Water Cycle");
    expect(guessTitle("Evaporation is when the sun heats water and it rises.")).toBe("");
  });

  it("drops admin lines for idea-finding but keeps the subject", () => {
    const t = studyText(CELL);
    expect(t).not.toMatch(/Martinez|Homework|BIO 101/);
    expect(t).toMatch(/Glycolysis happens in the cytoplasm/);
  });

  it("cleans PDF text: page numbers, running headers, split words", () => {
    const raw = ["Cell Biology 2024", "Photo-", "synthesis makes sugar.", "1", "Cell Biology 2024", "More text.", "2", "Cell Biology 2024", "Even more.", "3", "Cell Biology 2024", "End."].join("\n");
    const out = cleanNotes(raw);
    expect(out).toContain("Photosynthesis makes sugar.");
    expect(out.match(/Cell Biology 2024/g)).toHaveLength(1);
    expect(out).not.toMatch(/^\d$/m);
  });

  it("splits long notes at headings and paragraphs, never losing text", () => {
    const para = (n: number) => `Topic ${n}:\n` + Array.from({ length: 30 }, (_, i) => `Sentence ${i} about topic ${n} with several more words in it.`).join(" ");
    const notes = [1, 2, 3, 4].map(para).join("\n\n");
    const parts = splitSections(notes);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(5700);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(notes.replace(/\s+/g, " "));
    expect(splitSections("short notes")).toEqual(["short notes"]);
  });

  it("matches labels loosely and quotes exactly", () => {
    expect(sameLabel("Proton Gradients", "proton gradient")).toBe(true);
    expect(sameLabel("Glycolysis", "Krebs cycle")).toBe(false);
    const q = findQuote(CELL, "Proton gradient");
    expect(q).toBe("This builds a proton gradient.");
    expect(quoteInNotes(CELL, q)).toBe(true);
    expect(quoteInNotes(CELL, "Protons are tiny purple elephants")).toBe(false);
    // The title line is never used as the quote for an idea.
    expect(findQuote(CELL, "Cell respiration")).not.toMatch(/BIO 101/);
  });
});

describe("note conversion checks", () => {
  const out: TaskOut<"extract"> = {
    title: "Cell Respiration",
    subject: "Biology",
    maps: [
      {
        title: "Cell Respiration",
        concepts: [
          { label: "BIO 101", description: "", sourceQuote: "" },
          { label: "Cell respiration", description: "", sourceQuote: "" },
          { label: "Glycolysis", description: "", sourceQuote: "made up quote that is not in the notes" },
          { label: "Krebs cycle", description: "", sourceQuote: "" },
          { label: "Proton gradient", description: "", sourceQuote: "" },
          { label: "ATP synthase", description: "", sourceQuote: "" },
          { label: "Homework", description: "", sourceQuote: "" },
        ],
        links: [
          { from: "BIO 101", to: "Glycolysis", type: "leads_to", why: "" },
          { from: "Glycolysis", to: "Cell respiration", type: "is_part_of", why: "" },
          { from: "Krebs cycle", to: "Cell respiration", type: "is_part_of", why: "" },
          { from: "Proton gradient", to: "Cell respiration", type: "is_part_of", why: "" },
          { from: "Glycolysis", to: "Krebs cycle", type: "leads_to", why: "Pyruvate enters the cycle." },
          { from: "ATP synthase", to: "proton gradients", type: "requires", why: "ATP synthase uses the proton gradient." },
          { from: "Homework", to: "Krebs cycle", type: "causes", why: "" },
        ],
      },
    ],
  };

  it("drops title and admin ideas, fixes quotes, and doesn't link everything to the topic", () => {
    const [map] = mapsFromExtract(out, CELL);
    const labels = map.concepts.map((c) => c.label);
    expect(labels).not.toContain("BIO 101");
    expect(labels).not.toContain("Homework");
    const name = (id: string) => map.concepts.find((c) => c.id === id)!.label;
    const links = map.links.map((l) => `${name(l.source)} ${l.type} ${name(l.target)}`);
    expect(links).toContain("Glycolysis leads_to Krebs cycle");
    expect(links).toContain("ATP synthase requires Proton gradient"); // plural label still resolves
    // "X is part of <topic>" is dropped when X already has a real link…
    expect(links).not.toContain("Glycolysis is_part_of Cell respiration");
    expect(links).not.toContain("Krebs cycle is_part_of Cell respiration");
    // …and the topic keeps at most 2 links.
    expect(links.filter((l) => l.includes("Cell respiration")).length).toBeLessThanOrEqual(2);
    expect(map.links.every((l) => l.status === "ghost")).toBe(true);
    expect(map.links.find((l) => name(l.source) === "Glycolysis")!.reason).toBe("Pyruvate enters the cycle.");
    const gly = map.concepts.find((c) => c.label === "Glycolysis")!;
    expect(quoteInNotes(CELL, gly.sourceQuote!)).toBe(true);
  });

  it("folds tiny maps into a neighbour", () => {
    const tiny: TaskOut<"extract"> = {
      title: "T",
      subject: "S",
      maps: ["A", "B", "C"].map((k) => ({ title: k, concepts: [{ label: `${k} one`, description: "", sourceQuote: "" }, { label: `${k} two`, description: "", sourceQuote: "" }], links: [] })),
    };
    const maps = mapsFromExtract(tiny);
    expect(maps).toHaveLength(1);
    expect(maps[0].concepts).toHaveLength(6);
  });

  it("basic mode (no AI) never turns the title, teacher or homework into ideas", async () => {
    const res = await runMock("extract", { notes: CELL });
    expect(res.title).toBe("Cell Respiration");
    const maps = mapsFromExtract(res, CELL);
    const labels = maps.flatMap((m) => m.concepts.map((c) => c.label.toLowerCase()));
    for (const bad of ["bio 101", "martinez", "homework", "prof", "oct", "friday", "lecture", "happens", "makes"]) expect(labels, bad).not.toContain(bad);
    expect(labels).toContain("glycolysis");
    expect(labels).toContain("krebs cycle");
    for (const m of maps) for (const l of m.links) expect(l.reason, "every guessed link quotes its sentence").toBeTruthy();
  });
});

describe("on-device model pipeline", () => {
  it("lists ideas, then links them, mapping invented verbs and adding missing ideas found in the notes", async () => {
    const prompts: string[] = [];
    const ask = async (system: string, user: string) => {
      prompts.push(system);
      if (system.includes("list the key concepts"))
        return 'Sure! {"title":"Cell respiration","subject":"Biology","concepts":[{"label":"Glycolysis","description":"Splits glucose."},{"label":"Krebs cycle","description":"Releases CO2."},{"label":"Proton gradient","description":"Built by the chain."},{"label":"ATP synthase","description":"Makes ATP."}]}';
      expect(user).toContain("- Glycolysis");
      return '{"links":[{"from":"Glycolysis","to":"Pyruvate","type":"makes","why":"One glucose molecule is split into two pyruvate molecules."},{"from":"Proton gradient","to":"ATP synthase","type":"requires","why":"ATP synthase uses the proton gradient to make about 32 ATP."},{"from":"Glycolysis","to":"Unicorns","type":"causes","why":"n/a"},{"from":"Krebs cycle","to":"Glycolysis","type":"teleports","why":"x"}]}';
    };
    const out = await extractInSteps({ notes: CELL }, ask);
    expect(prompts).toHaveLength(2);
    expect(out.title).toBe("Cell Respiration"); // from the notes' own title line, minus the course code
    const m = out.maps[0];
    expect(m.concepts.map((c) => c.label)).toContain("Pyruvate"); // in the notes → joins the map
    expect(m.concepts.map((c) => c.label)).not.toContain("Unicorns"); // not in the notes
    expect(m.links).toContainEqual(expect.objectContaining({ from: "Glycolysis", to: "Pyruvate", type: "produces" }));
    expect(m.links).toContainEqual(expect.objectContaining({ from: "ATP synthase", to: "Proton gradient", type: "requires" })); // flipped
    expect(m.links.some((l) => (l.type as string) === "teleports")).toBe(false);
    const maps = mapsFromExtract(out, CELL);
    expect(maps[0].links).toHaveLength(2);
  });

  it("retries once when the model returns broken JSON", async () => {
    let calls = 0;
    const ask = async (system: string) => {
      calls++;
      if (calls === 1) return '{"title":"x","concepts":[{"label":"Glyc';
      if (system.includes("list the key concepts")) return '{"title":"x","subject":"y","concepts":[{"label":"Glycolysis","description":"a"},{"label":"Krebs cycle","description":"b"}]}';
      return '{"links":[]}';
    };
    const out = await extractInSteps({ notes: CELL }, ask);
    expect(calls).toBe(3);
    expect(out.maps[0].concepts).toHaveLength(2);
  });

  it("only flips a link when the reason is unambiguous", () => {
    const l = { from: "Glycolysis", to: "ATP", type: "produces", why: "It splits glucose and makes 2 ATP." };
    expect(fixDirection(l)).toEqual(l);
    expect(fixDirection({ from: "Proton gradient", to: "ATP synthase", type: "requires", why: "The proton gradient is used by ATP synthase." })).toMatchObject({ from: "ATP synthase", to: "Proton gradient" });
  });
});

describe("tutor rules enforced in code", () => {
  const link = { source: { label: "A" }, target: { label: "B" }, type: "causes" as const, reason: "A heats B." };
  const base: TaskIn<"grade"> = { mode: "link", link, question: "Why?", answer: "because of heat", attempt: 3, mustReveal: true, notes: "", recentWrong: [] };
  const wrong: TaskOut<"grade"> = { verdict: "incorrect", excellent: true, feedback: "No.", followUp: "", reveal: null, misconception: null, sources: [], outsideNotes: false };

  it("always reveals on the last rung, using Lin's reason", () => {
    const o = fixOutput("grade", base, wrong);
    expect(o.reveal?.answer).toBe("A heats B.");
    expect(o.excellent).toBe(false);
  });
  it("never reveals early and always gives a next hint", () => {
    const o = fixOutput("grade", { ...base, attempt: 1, mustReveal: false }, { ...wrong, reveal: { answer: "x", explanation: "y", checkQuestion: "z" } });
    expect(o.reveal).toBeNull();
    expect(o.followUp).not.toBe("");
  });
  it("treats idk as no attempt", () => {
    expect(isLowEffort("idk")).toBe(true);
    expect(isLowEffort("I don't know")).toBe(true);
    expect(isLowEffort("heat moves the water")).toBe(false);
    expect(fixOutput("grade", { ...base, answer: "idk" }, wrong).verdict).toBe("low_effort");
  });
});

describe("audio helpers", () => {
  it("cuts long audio at quiet moments and keeps every sample", () => {
    const rate = 16000;
    const audio = new Float32Array(rate * 70);
    for (let i = 0; i < audio.length; i++) audio[i] = Math.sin(i / 20) * 0.5;
    audio.fill(0, rate * 25, rate * 25 + rate / 2); // a pause at 25s
    const parts = splitAudio(audio, rate);
    expect(parts.length).toBe(3);
    expect(parts.reduce((n, p) => n + p.length, 0)).toBe(audio.length);
    expect(Math.abs(parts[0].length / rate - 25.2)).toBeLessThan(0.4);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(rate * 28);
  });
  it("detects silence, joins transcripts and resamples", () => {
    expect(isSilent(new Float32Array(16000))).toBe(true);
    expect(isSilent(new Float32Array(16000).fill(0.2))).toBe(false);
    expect(joinTranscripts([" The cell membrane ", "[BLANK_AUDIO]", "membrane lets water in. "])).toBe("The cell membrane lets water in.");
    const out = toMono16k([new Float32Array(48000).fill(1), new Float32Array(48000).fill(0)], 48000);
    expect(out.length).toBe(16000);
    expect(out[100]).toBeCloseTo(0.5);
  });
});
