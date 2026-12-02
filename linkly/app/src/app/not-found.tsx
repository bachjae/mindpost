import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center px-5 py-12 text-center"
      style={{
        backgroundImage: "radial-gradient(55% 40% at 50% 0%, var(--accent-soft), transparent 70%)",
      }}
    >
      <div className="sheet w-full max-w-md space-y-4 p-8">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-accent">
          <Compass className="size-5" strokeWidth={1.85} aria-hidden />
        </div>
        <span className="mono inline-block rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">
          404 · Not Found
        </span>
        <h1 className="text-[1.625rem] leading-tight tracking-[-0.025em]">That page isn&apos;t here</h1>
        <p className="mx-auto max-w-xs text-[0.9375rem] leading-relaxed text-text-2">
          The link may be outdated, or the notebook was deleted on this device.
        </p>
        <div className="pt-2">
          <Link href="/home" className={buttonClass("accent", "md", "rounded-xl px-6")}>
            Go to my notebooks
          </Link>
        </div>
      </div>
    </main>
  );
}
