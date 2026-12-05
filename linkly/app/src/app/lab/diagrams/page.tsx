import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lab } from "./Lab";

export const metadata: Metadata = { title: "Diagram lab", robots: { index: false, follow: false } };

/** Every kind of diagram on one page, with sample topics, for checking how they look. Not in production. */
export default function Page() {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === "production") notFound();
  return <Lab />;
}
