import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import initSqlJs from "sql.js";
import { parseQuizlet } from "@/lib/import/quizlet";
import { parseAnkiTxt, parseApkg } from "@/lib/import/anki";
import { extractFileText } from "@/lib/import/files";

const sqlJs = () => initSqlJs();
const toAB = (u: Uint8Array): ArrayBuffer =>
  u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

describe("parseQuizlet", () => {
  it("parses tab separated", () => {
    expect(parseQuizlet("cat\tA small   pet\ndog\tBarks\n\nbad line")).toEqual([
      { term: "cat", definition: "A small pet" },
      { term: "dog", definition: "Barks" },
    ]);
  });
  it("parses ' - ' separator", () => {
    expect(parseQuizlet("Paris - capital of France\nRome - capital of Italy")).toEqual([
      { term: "Paris", definition: "capital of France" },
      { term: "Rome", definition: "capital of Italy" },
    ]);
  });
  it("parses semicolon-separated cards", () => {
    expect(parseQuizlet("a,1;b,2;c,3")).toEqual([
      { term: "a", definition: "1" },
      { term: "b", definition: "2" },
      { term: "c", definition: "3" },
    ]);
  });
  it("caps at 500", () => {
    const t = Array.from({ length: 600 }, (_, i) => `t${i}\td${i}`).join("\n");
    expect(parseQuizlet(t)).toHaveLength(500);
  });
});

describe("parseAnkiTxt", () => {
  it("skips headers, strips html and entities", () => {
    const txt = "#separator:tab\n#html:true\n<b>Hello</b>&nbsp;world\tA &amp; B<br>line\n";
    expect(parseAnkiTxt(txt)).toEqual([{ term: "Hello world", definition: "A & B line" }]);
  });
  it("honors separator directive", () => {
    expect(parseAnkiTxt("#separator:semicolon\nx;y")).toEqual([{ term: "x", definition: "y" }]);
  });
  it("handles cloze", () => {
    expect(parseAnkiTxt("The capital is {{c1::Paris::city}}.\textra")).toEqual([
      { term: "The capital is ___.", definition: "The capital is Paris." },
    ]);
  });
});

async function buildDb(notes: string[], decks: object): Promise<Uint8Array> {
  const SQL = await sqlJs();
  const db = new SQL.Database();
  db.run("create table col(decks text); create table notes(flds text);");
  db.run("insert into col values (?)", [JSON.stringify(decks)]);
  for (const n of notes) db.run("insert into notes values (?)", [n]);
  const out = db.export();
  db.close();
  return out;
}

describe("parseApkg", () => {
  it("reads anki2 db", async () => {
    const db = await buildDb(["<i>Q1</i>\x1fA1", "Cloze {{c1::x}}\x1f"], {
      "1": { name: "Default" },
      "2": { name: "Biology" },
    });
    const zip = new JSZip();
    zip.file("collection.anki2", db);
    const data = toAB(await zip.generateAsync({ type: "uint8array" }));
    const res = await parseApkg(data, { sqlJs });
    expect(res.title).toBe("Biology");
    expect(res.cards).toEqual([
      { term: "Q1", definition: "A1" },
      { term: "Cloze ___", definition: "Cloze x" },
    ]);
  });
  it("rejects anki21b with friendly error", async () => {
    const zip = new JSZip();
    zip.file("collection.anki21b", new Uint8Array([1, 2, 3]));
    const data = toAB(await zip.generateAsync({ type: "uint8array" }));
    await expect(parseApkg(data, { sqlJs })).rejects.toThrow(/newer Anki format/);
  });
  it("rejects dummy note", async () => {
    const db = await buildDb(["Please update to the latest Anki version\x1fx"], {});
    const zip = new JSZip();
    zip.file("collection.anki2", db);
    const data = toAB(await zip.generateAsync({ type: "uint8array" }));
    await expect(parseApkg(data, { sqlJs })).rejects.toThrow(/newer Anki format/);
  });
});

describe("extractFileText", () => {
  it("extracts pptx slides and notes", async () => {
    const slide = (a: string, b: string) =>
      `<p:sld><a:p><a:r><a:t>${a}</a:t></a:r></a:p><a:p><a:r><a:t>${b} &amp; more</a:t></a:r></a:p></p:sld>`;
    const zip = new JSZip();
    zip.file("ppt/slides/slide2.xml", slide("Second", "Body2"));
    zip.file("ppt/slides/slide1.xml", slide("First", "Body1"));
    zip.file("ppt/notesSlides/notesSlide1.xml", "<p:notes><a:p><a:r><a:t>Say hi</a:t></a:r></a:p></p:notes>");
    const data = toAB(await zip.generateAsync({ type: "uint8array" }));
    const { text, kind } = await extractFileText("deck.pptx", "", data);
    expect(kind).toBe("slides");
    expect(text.indexOf("Slide 1:")).toBeLessThan(text.indexOf("Slide 2:"));
    expect(text).toContain("Body1 & more");
    expect(text).toContain("Say hi");
  });
  it("extracts docx", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", "<w:document><w:p><w:r><w:t>One</w:t></w:r></w:p><w:p><w:r><w:t>Two</w:t></w:r></w:p></w:document>");
    const data = toAB(await zip.generateAsync({ type: "uint8array" }));
    expect((await extractFileText("a.docx", "", data)).text).toBe("One\nTwo");
  });
  it("extracts plain text and rejects unknown", async () => {
    const data = toAB(new TextEncoder().encode("hello notes"));
    expect(await extractFileText("n.txt", "text/plain", data)).toEqual({ text: "hello notes", kind: "text" });
    await expect(extractFileText("x.exe", "application/octet-stream", data)).rejects.toThrow(/Unsupported/);
  });
});
