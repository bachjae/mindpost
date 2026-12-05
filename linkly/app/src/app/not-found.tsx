import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main
      className="plain bg-bg flex min-h-dvh flex-col items-center justify-center px-5 py-12 text-center"
    >
      <div className="sheet w-full max-w-md space-y-4 p-8">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-accent">
          <Compass className="size-5" strokeWidth={1.85} aria-hidden />
        </div>
        <p className="text-[0.8125rem] text-muted">Error 404</p>
        <h1 className="text-[1.625rem] leading-tight tracking-[-0.025em]">That page isn’t here</h1>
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
