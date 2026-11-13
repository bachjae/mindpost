"use client";
// Reading printed notes from a photo on this device (Tesseract, Apache-2.0), when no AI can read it.
// The English model (a few MB) downloads once. Handwriting is better read by the AI; print works well here.

type Worker = { recognize: (img: Blob | string) => Promise<{ data: { text: string; confidence: number } }>; terminate: () => Promise<unknown> };
let worker: Promise<Worker> | null = null;

function getWorker(onProgress?: (p: number) => void): Promise<Worker> {
  if (!worker) {
    worker = (async () => {
      const { createWorker } = await import("tesseract.js");
      return (await createWorker("eng", 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") onProgress?.(m.progress);
        },
      })) as unknown as Worker;
    })();
    worker.catch(() => {
      worker = null;
    });
  }
  return worker;
}

/** Text from a photo (JPEG as base64), tidied: words split across lines rejoined, stray symbols and blank lines dropped. */
export async function readPhotoOnDevice(jpegBase64: string, onProgress?: (p: number) => void): Promise<string> {
  const w = await getWorker(onProgress);
  const { data } = await w.recognize(`data:image/jpeg;base64,${jpegBase64}`);
  return data.text
    .replace(/[|~_]{2,}/g, " ")
    .replace(/(\w)-\n(\w)/g, "$1$2")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1)
    .join("\n");
}
