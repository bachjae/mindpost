"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lin } from "@/components/Lin";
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
    <Card className="w-full max-w-md space-y-3 text-center" role="status">
      <div className="flex justify-center"><Lin size={72} mood={state === "done" ? "sleepy" : "thinking"} /></div>
      {state === "working" && <Spinner className="mx-auto" />}
      {state === "done" && (
        <>
          <h1 className="font-display text-2xl font-bold">You&apos;re unsubscribed</h1>
          <p className="text-text-2">No more reminder emails. You can turn them back on in Settings anytime.</p>
        </>
      )}
      {state === "failed" && (
        <>
          <h1 className="font-display text-2xl font-bold">That link didn&apos;t work</h1>
          <p className="text-text-2">It may be expired or incomplete. You can switch reminders off in Settings after signing in.</p>
        </>
      )}
      <Link href="/" className="inline-block font-bold text-primary underline">Back to Linkly</Link>
    </Card>
  );
}

export default function UnsubscribePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <Suspense fallback={<Spinner />}>
        <Inner />
      </Suspense>
    </main>
  );
}
