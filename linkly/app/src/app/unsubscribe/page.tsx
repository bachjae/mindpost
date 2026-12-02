"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { Card, Spinner } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

function Inner() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<"working" | "done" | "failed">("working");

  useEffect(() => {
    const sb = getSupabase();
    let cancelled = false;
    const run = token && sb ? Promise.resolve(sb.rpc("unsubscribe", { token })) : Promise.resolve({ data: null, error: true });
    run.then(({ data, error }) => {
      if (!cancelled) setState(!error && data === true ? "done" : "failed");
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="flex justify-center">
        <Link href="/" aria-label="Linkly home">
          <Logo />
        </Link>
      </div>
      <Card className="w-full space-y-3.5 p-7 text-center" role="status">
        {state === "working" && (
          <div className="py-4">
            <Spinner className="mx-auto" />
          </div>
        )}
        {state === "done" && (
          <>
            <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-[color-mix(in_srgb,var(--good)_30%,var(--border))] bg-good-soft text-good">
              <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden />
            </span>
            <h1 className="text-[1.5rem] tracking-[-0.025em]">You&apos;re unsubscribed</h1>
            <p className="text-[0.9375rem] leading-relaxed text-text-2">
              No more reminder emails. You can turn them back on in Settings anytime.
            </p>
          </>
        )}
        {state === "failed" && (
          <>
            <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-text-2">
              <AlertCircle className="size-5" strokeWidth={1.85} aria-hidden />
            </span>
            <h1 className="text-[1.5rem] tracking-[-0.025em]">That link didn&apos;t work</h1>
            <p className="text-[0.9375rem] leading-relaxed text-text-2">
              It may be expired or incomplete. You can switch reminders off in Settings after signing in.
            </p>
          </>
        )}
        <div className="pt-2">
          <Link
            href="/"
            className="ui inline-flex h-9.5 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-4 text-[0.8125rem] font-semibold text-text transition-colors hover:border-border-strong hover:bg-surface-3"
          >
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden />
            Back to Linkly
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <main
      className="flex min-h-dvh items-center justify-center px-5 py-12"
      style={{
        backgroundImage: "radial-gradient(55% 40% at 50% 0%, var(--accent-soft), transparent 70%)",
      }}
    >
      <Suspense fallback={<Spinner />}>
        <Inner />
      </Suspense>
    </main>
  );
}
