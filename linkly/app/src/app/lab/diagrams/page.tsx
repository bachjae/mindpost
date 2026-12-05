import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lab } from "./Lab";

export const metadata: Metadata = { title: "Diagram lab", robots: { index: false, follow: false } };

/** Every kind of diagram on one page, with sample topics, for checking how they look. Not in production. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") notFound();
  const q = await searchParams;
  const k = typeof q.k === "string" ? Number(q.k) : null;
  return <Lab only={k !== null && Number.isFinite(k) ? k : null} dark={q.theme === "dark"} view={q.view === "diagram" ? "diagram" : "picture"} />;
}
