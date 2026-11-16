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
  await page.goto("/new?tab=file");
  const big = (WATER_NOTES + "\n\n").repeat(Math.ceil((5 * 1024 * 1024) / WATER_NOTES.length));
  await page.locator("#file-input").setInputFiles({ name: "huge-notes.txt", mimeType: "text/plain", buffer: Buffer.from(big) });
  await expect(page.getByText("Text from huge-notes.txt")).toBeVisible();
  await expect(page.getByLabel("Text from your file")).toHaveValue(/Evaporation/);
  expect(await page.getByLabel("Text from your file").inputValue().then((v) => v.length)).toBe(big.length);
  await expect(page.getByText(/bigger than|too large/i)).toHaveCount(0);

  // PDFs are read on the device too.
  await page.locator("#file-input").setInputFiles({ name: "lecture.pdf", mimeType: "application/pdf", buffer: pdfWith("Photosynthesis turns light into chemical energy in plants.") });
  await expect(page.getByLabel("Text from your file")).toHaveValue(/Photosynthesis turns light into chemical energy/);
  expect(uploads).toEqual([]);
});

test("long notes become maps from every part, and are kept in full", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  // About 130k characters: three parts for the AI (it reads up to 50k at a time).
  const sections = Array.from({ length: 30 }, (_, i) => `Topic ${i + 1}\n${WATER_NOTES.replace(/Water Cycle\n/, "")}`);
  const notes = sections.join("\n\n").repeat(6).slice(0, 130_000);
  await page.getByLabel("Title").fill("Huge notes");
  await page.getByLabel("Your notes").fill(notes);
  await expect(page.getByText(/characters/)).toContainText("130,000");
  await page.getByRole("button", { name: "Build my notebook" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/, { timeout: 60_000 });
  const id = page.url().split("/nb/")[1];
  await expect
    .poll(async () => {
      const nb = ((await readNotebooks(page)) as { id: string; notes: string; maps: unknown[] }[]).find((n) => n.id === id);
      return nb ? { notes: nb.notes.length, enoughMaps: nb.maps.length >= 3 } : null;
    })
    .toEqual({ notes: 130_000, enoughMaps: true });
});
