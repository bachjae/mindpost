"use client";
// Read a PDF, PowerPoint, Word or text file on this device: nothing is uploaded, so there's no size limit,
// and it works offline (in the Android app too).
export async function readFileOnDevice(file: File): Promise<{ text: string; kind: "pdf" | "slides" | "text" }> {
  const { extractFileText } = await import("./files");
  return extractFileText(file.name, file.type, await file.arrayBuffer());
}
