import { test, expect } from "./fixtures";
import { passAgeGate, readKv } from "./helpers";
import { deflateSync } from "node:zlib";

const CARDS: [string, string][] = [
  ["Mitochondria", "Organelle that produces most of the cell's ATP"],
  ["Ribosome", "Structure that builds proteins from amino acids"],
  ["Nucleus", "Holds the cell's DNA and controls activity"],
  ["Cytoplasm", "Jelly-like fluid that fills the cell"],
  ["Cell membrane", "Barrier that controls what enters and leaves"],
  ["Golgi apparatus", "Packages and ships proteins out of the cell"],
];

function tinyPng(): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(8, 0);
  ihdr.writeUInt32BE(8, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.concat(Array.from({ length: 8 }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(24, 255)])));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

test("Quizlet paste creates a notebook with the terms as concepts", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new?tab=import");
  await page.getByLabel("Title").fill("Cell biology");
  await page.getByLabel("Quizlet export").fill(CARDS.map((c) => c.join("\t")).join("\n"));
  await expect(page.getByText("Found 6 cards")).toBeVisible();
  await page.getByRole("button", { name: "Build my maps" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Cell biology", level: 1 })).toBeVisible();
  await expect.poll(async () => ((await readKv(page, "notebooks")) ?? []).some((n: any) => n.title === "Cell biology")).toBe(true);
  const nbs = await readKv(page, "notebooks");
  const nb = nbs.find((n: any) => n.title === "Cell biology");
  const labels: string[] = nb.maps.flatMap((m: any) => m.concepts.map((c: any) => c.label));
  expect(labels.sort()).toEqual(CARDS.map((c) => c[0]).sort());
  expect(nb.sources[0].kind).toBe("quizlet");
});

test("plain .txt upload works", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByRole("tab", { name: "Upload file" }).click();
  await page.getByLabel(/Drop a file here/).setInputFiles({
    name: "water.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "Evaporation: the sun heats water and turns it into vapor that rises.\nCondensation: vapor cools and forms clouds.\nPrecipitation: water falls as rain or snow.\nRunoff: water flows over land into rivers.\n",
    ),
  });
  const text = page.getByLabel("Text from your file");
  await expect(text).toHaveValue(/Evaporation: the sun heats water/);
  await page.getByLabel("Title").fill("Uploaded notes");
  await page.getByRole("button", { name: "Build my maps" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Uploaded notes", level: 1 })).toBeVisible();
  await expect(page.getByText("water.txt")).toBeVisible();
});

test("photo tab shows a friendly error in demo AI mode", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new?tab=photo");
  await page.getByLabel(/Take or choose photos/).setInputFiles({ name: "note.png", mimeType: "image/png", buffer: tinyPng() });
  await expect(page.getByText(/Reading handwriting needs the Gemini AI key/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Build my maps" })).toBeDisabled();
});
