import JSZip from "jszip";
import { extractText, getDocumentProxy } from "unpdf";

export type FileKind = "pdf" | "slides" | "text";

export class FileImportError extends Error {
  constructor(
    message: string,
    public status: number = 400,
  ) {
    super(message);
  }
}

const SCANNED_PDF_ERROR =
  "This PDF looks like scanned images. Add photos of the pages instead (Photo of notes) so Stickwell can read them.";

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, "&");
}

/** Extract paragraphs: text of each <pTag> joined from its <tTag> runs. */
function paragraphs(xml: string, pTag: string, tTag: string): string[] {
  const out: string[] = [];
  const pRe = new RegExp(`<${pTag}[\\s>][\\s\\S]*?</${pTag}>`, "g");
  const tRe = new RegExp(`<${tTag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tTag}>`, "g");
  for (const p of xml.match(pRe) ?? []) {
    let line = "";
    for (const m of p.matchAll(tRe)) line += decodeXml(m[1]);
    line = line.trim();
    if (line) out.push(line);
  }
  return out;
}

function numericEntries(zip: JSZip, re: RegExp): { n: number; path: string }[] {
  const items: { n: number; path: string }[] = [];
  zip.forEach((path) => {
    const m = re.exec(path);
    if (m) items.push({ n: parseInt(m[1], 10), path });
  });
  return items.sort((a, b) => a.n - b.n);
}

async function extractPptx(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const slides = numericEntries(zip, /^ppt\/slides\/slide(\d+)\.xml$/);
  if (!slides.length) throw new FileImportError("Couldn't find any slides in this file.");
  const notes = new Map<number, string>();
  for (const { n, path } of numericEntries(zip, /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/)) {
    const xml = await zip.file(path)!.async("string");
    const text = paragraphs(xml, "a:p", "a:t").join("\n");
    if (text) notes.set(n, text);
  }
  const blocks: string[] = [];
  for (const { n, path } of slides) {
    const xml = await zip.file(path)!.async("string");
    const lines = paragraphs(xml, "a:p", "a:t");
    let block = `Slide ${n}:\n${lines.join("\n")}`;
    const note = notes.get(n);
    if (note) block += `\nNotes:\n${note}`;
    blocks.push(block.trim());
  }
  return blocks.join("\n\n");
}

async function extractDocx(data: ArrayBuffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const f = zip.file("word/document.xml");
  if (!f) throw new FileImportError("Couldn't read this Word document.");
  const xml = await f.async("string");
  return paragraphs(xml, "w:p", "w:t").join("\n");
}

async function extractPdf(data: ArrayBuffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(text) ? text : [text];
  return pages.map((p) => p.trim()).filter(Boolean).join("\n\n");
}

export async function extractFileText(
  name: string,
  mime: string,
  data: ArrayBuffer,
): Promise<{ text: string; kind: FileKind }> {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  const m = (mime ?? "").toLowerCase();

  try {
    if (ext === "pdf" || m === "application/pdf") {
      const text = await extractPdf(data);
      if (text.trim().length < 20) throw new FileImportError(SCANNED_PDF_ERROR, 422);
      return { text, kind: "pdf" };
    }
    if (ext === "pptx" || m.includes("presentationml")) {
      return { text: await extractPptx(data), kind: "slides" };
    }
    if (ext === "docx" || m.includes("wordprocessingml")) {
      return { text: await extractDocx(data), kind: "text" };
    }
    if (ext === "txt" || ext === "md" || ext === "markdown" || m.startsWith("text/")) {
      return { text: new TextDecoder("utf-8").decode(data), kind: "text" };
    }
  } catch (e) {
    if (e instanceof FileImportError) throw e;
    throw new FileImportError("Couldn't read this file. It may be damaged or password protected.");
  }
  throw new FileImportError("Unsupported file type. Use PDF, PPTX, DOCX, TXT or MD.", 415);
}
