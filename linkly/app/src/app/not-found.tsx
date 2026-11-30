import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 text-center">
      <h1 className="text-[1.75rem] leading-tight">That page isn&apos;t here</h1>
      <p className="max-w-xs text-text-2">The link may be old, or the notebook was deleted on this device.</p>
      <Link href="/home" className={buttonClass("primary", "md", "mt-3")}>
        Go to my notebooks
      </Link>
    </main>
  );
}
