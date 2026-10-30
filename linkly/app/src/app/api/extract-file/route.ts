import { extractFileText, FileImportError } from "@/lib/import/files";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Couldn't read the upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "No file uploaded." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "File is too large. The limit is 4 MB." }, { status: 413 });
  }
  try {
    const { text, kind } = await extractFileText(file.name, file.type, await file.arrayBuffer());
    return Response.json({ text, name: file.name, kind });
  } catch (e) {
    if (e instanceof FileImportError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    return Response.json({ error: "Couldn't read this file." }, { status: 400 });
  }
}
