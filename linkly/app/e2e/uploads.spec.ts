// No upload limits: files are read on the device, and long notes are read by the AI in parts.
import { test, expect } from "./fixtures";
import { passAgeGate, readNotebooks, WATER_NOTES } from "./helpers";

/** A tiny one-page PDF with a line of text (enough for pdf.js). */
function pdfWith(text: string): Buffer {
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

test("a file bigger than the old 4 MB limit is read on the device, nothing uploaded", async ({ page }) => {
  await passAgeGate(page);
  const uploads: string[] = [];
  page.on("request", (r) => r.url().includes("/api/extract-file") && uploads.push(r.url()));
  await page.goto("/new");
  const big = (WATER_NOTES + "\n\n").repeat(Math.ceil((5 * 1024 * 1024) / WATER_NOTES.length));
  const files = page.getByLabel("Add a file or recording");
  const box = page.getByLabel("Your notes");
  await files.setInputFiles({ name: "huge-notes.txt", mimeType: "text/plain", buffer: Buffer.from(big) });
  await expect(page.getByRole("list", { name: "Added" })).toContainText("huge-notes.txt");
  await expect(box).toHaveValue(/Evaporation/);
  expect(await box.inputValue().then((v) => v.length)).toBe(big.trim().length);
  await expect(page.getByText(/bigger than|too large/i)).toHaveCount(0);

  // PDFs are read on the device too, and join what is already there.
  await files.setInputFiles({ name: "lecture.pdf", mimeType: "application/pdf", buffer: pdfWith("Photosynthesis turns light into chemical energy in plants.") });
  await expect(box).toHaveValue(/Photosynthesis turns light into chemical energy/, { timeout: 30_000 });
  expect(uploads).toEqual([]);
});

test("long notes are written up from every part, and are kept in full", async ({ page }) => {
  test.setTimeout(120_000);
  await passAgeGate(page);
  await page.goto("/new");
  // About 130k characters: more than one request can carry, so they are written up in parts.
  const sections = Array.from({ length: 30 }, (_, i) => `Topic ${i + 1}\n${WATER_NOTES.replace(/Water Cycle\n/, "")}`);
  const notes = sections.join("\n\n").repeat(6).slice(0, 130_000);
  await page.getByLabel("Title").fill("Huge notes");
  await page.getByLabel("Your notes").fill(notes);
  await page.getByRole("button", { name: "Make my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/, { timeout: 60_000 });
  const id = page.url().split("/nb/")[1];
  await expect
    .poll(
      async () => {
        const nb = ((await readNotebooks(page)) as { id: string; notes: string; guide?: string; maps: unknown[]; pending?: string[] }[]).find((n) => n.id === id);
        return nb ? { notes: nb.notes.length, guide: (nb.guide ?? "").length > 100_000, enoughMaps: nb.maps.length >= 3, done: !nb.pending?.length } : null;
      },
      { timeout: 60_000 },
    )
    .toEqual({ notes: notes.trim().length, guide: true, enoughMaps: true, done: true });
});

/** A few seconds of tone as a WAV file (16-bit mono). */
function wav(seconds = 3, rate = 16_000): Buffer {
  const n = seconds * rate;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 440) * 12_000), 44 + i * 2);
  return buf;
}

test("a recording is written down on the device and read as a lecture", async ({ page }) => {
  // The speech model is a stand-in (it is a large download); decoding the file and the rest of the app are real.
  await page.addInitScript(() => {
    const RealWorker = window.Worker;
    const w = window as unknown as { __heard: number[] };
    w.__heard = [];
    class FakeSpeechWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      postMessage(msg: { type: string; id?: number; audio?: Float32Array }) {
        const reply = (data: unknown) => setTimeout(() => this.onmessage?.({ data } as MessageEvent), 10);
        if (msg.type === "load") reply({ type: "ready" });
        if (msg.type === "transcribe") {
          w.__heard.push(msg.audio!.length);
          reply({ type: "result", id: msg.id, text: "okay so um today we are going to talk about osmosis so osmosis is the movement of water across a membrane from low solute concentration to high solute concentration okay and um a membrane that lets water through but not solute is called semipermeable so yeah the water keeps moving until the two sides are balanced right" });
        }
      }
      terminate() {}
    }
    window.Worker = function (url: string | URL, opts?: WorkerOptions) {
      return String(url).includes("speech-worker") ? (new FakeSpeechWorker() as unknown as Worker) : new RealWorker(url, opts);
    } as unknown as typeof Worker;
  });
  await passAgeGate(page, undefined, { sample: false });
  await page.getByLabel("Add a file or recording").setInputFiles({ name: "lecture.wav", mimeType: "audio/wav", buffer: wav() });
  await expect(page.getByRole("list", { name: "Added" })).toContainText("lecture.wav");
  await expect(page.getByLabel("Your notes")).toHaveValue(/osmosis is the movement of water/i, { timeout: 30_000 });
  // The whole recording reached the speech model, at 16 kHz.
  expect(await page.evaluate(() => (window as unknown as { __heard: number[] }).__heard.reduce((a, b) => a + b, 0))).toBe(3 * 16_000);
  // Speech is recognised as such, so it is cleaned up rather than treated as written notes.
  await expect(page.getByTestId("detected")).toContainText("a lecture or recording");
  await page.getByRole("button", { name: "Make my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await expect.poll(async () => ((await readNotebooks(page)) as { id: string; guide?: string; sources: { kind: string }[] }[]).find((n) => n.id === id)?.sources[0]?.kind).toBe("audio");
  const nb = ((await readNotebooks(page)) as { id: string; guide: string; notes: string }[]).find((n) => n.id === id)!;
  // What was heard is kept as it was said (minus the "um"s the dictation tidy-up drops); the notes lose the chatter.
  expect(nb.notes).toMatch(/^Okay so today we are going to talk about osmosis/i);
  expect(nb.guide).not.toMatch(/\bokay so\b/i);
  expect(nb.guide).toMatch(/osmosis/i);
});
