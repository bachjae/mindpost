"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { Button, ButtonLink, Card, Input, Spinner } from "@/components/ui";
import { cloudEnabled, getSupabase, googleSignInEnabled } from "@/lib/supabase";
import { useLinkly } from "@/lib/store/StoreProvider";

export default function LoginPage() {
  const router = useRouter();
  const { ready, mode } = useLinkly();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = cloudEnabled();
  // Only offer Google when the project has it switched on; otherwise Supabase shows a raw error page.
  const [googleOn, setGoogleOn] = useState(false);

  useEffect(() => {
    if (ready && mode === "cloud") router.replace("/home");
  }, [ready, mode, router]);

  useEffect(() => {
    let live = true;
    if (enabled) googleSignInEnabled().then((on) => live && setGoogleOn(on));
    return () => {
      live = false;
    };
  }, [enabled]);

  async function google() {
    const sb = getSupabase();
    if (!sb) return;
    setError(null);
    setBusy("google");
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/home` } });
    if (error) {
      setError(error.message);
      setBusy(null);
    }
  }

  async function magic(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb || !email.trim()) return;
    setError(null);
    setBusy("email");
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${location.origin}/home` } });
    setBusy(null);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-12"
      style={{
        backgroundImage: "radial-gradient(60% 45% at 50% 0%, var(--accent-soft), transparent 70%)",
      }}
    >
      <div className="w-full max-w-[25rem]">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" aria-label="Linkly home">
            <Logo />
          </Link>
          <span className="mono rounded-full border border-border bg-surface/80 px-2.5 py-0.5 text-[0.6875rem] font-medium uppercase tracking-wider text-muted">
            Cloud Sync
          </span>
        </div>

        <Card
          className="w-full space-y-5 p-6 sm:p-7"
          style={{
            backgroundImage: "radial-gradient(120% 80% at 100% 0%, var(--accent-soft), transparent 65%)",
          }}
        >
          <div>
            <h1 className="text-[1.5rem] tracking-[-0.025em]">Welcome to Linkly</h1>
            {enabled && !sent && (
              <p className="mt-1.5 text-[0.875rem] leading-relaxed text-text-2">
                Sync your notebooks, diagrams, and streak across devices. Guest notes migrate automatically.
              </p>
            )}
          </div>

          {!enabled ? (
            <div className="space-y-4">
              <p className="text-[0.9375rem] leading-relaxed text-text-2">
                Cloud accounts aren&apos;t configured on this server yet. Your notes and progress are saved locally on this device.
              </p>
              <ButtonLink href="/home" variant="accent" className="w-full rounded-xl">
                Go to my notebooks
              </ButtonLink>
            </div>
          ) : sent ? (
            <div role="status" className="space-y-4 rounded-xl border border-border bg-surface-2/70 p-4">
              <div className="flex items-center gap-2.5 text-text">
                <CheckCircle2 className="size-5 shrink-0 text-good" strokeWidth={2} aria-hidden />
                <h2 className="text-[1.0625rem] font-semibold">Check your inbox</h2>
              </div>
              <p className="text-[0.875rem] leading-relaxed text-text-2">
                We sent a sign-in link to <strong className="font-semibold text-text">{email}</strong>. Open it on this device to continue.
              </p>
              <Button variant="secondary" size="sm" onClick={() => setSent(false)} className="w-full rounded-lg">
                Use a different email
              </Button>
            </div>
          ) : (
            <>
              {googleOn && (
                <>
                  <Button variant="secondary" size="lg" className="w-full rounded-xl" onClick={google} disabled={busy !== null}>
                    {busy === "google" ? <Spinner /> : null} Continue with Google
                  </Button>
                  <div className="mono flex items-center gap-3 text-[0.6875rem] uppercase tracking-wider text-muted" aria-hidden>
                    <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}

              <form onSubmit={magic} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="ui block text-[0.8125rem] font-medium text-text" htmlFor="email">
                    Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@university.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10.5 rounded-xl bg-surface-2/80"
                  />
                </div>
                <Button
                  type="submit"
                  variant="accent"
                  className="h-10.5 w-full rounded-xl font-semibold"
                  disabled={busy !== null || !email.trim()}
                >
                  {busy === "email" ? <Spinner /> : <Mail className="size-4" strokeWidth={1.9} aria-hidden />}
                  Email me a sign-in link
                </Button>
              </form>

              {error && (
                <p role="alert" className="ui rounded-xl border border-bad/25 bg-bad-soft px-3.5 py-2.5 text-[0.8125rem] font-medium text-bad">
                  {error}
                </p>
              )}

              <p className="ui border-t border-border pt-4 text-[0.75rem] leading-relaxed text-muted">
                By continuing you confirm you&apos;re 18+ and agree to the{" "}
                <Link href="/terms" className="text-text-2 underline underline-offset-3 hover:text-text">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-text-2 underline underline-offset-3 hover:text-text">
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}
        </Card>

        <div className="mt-5 text-center">
          <Link href="/" className="ui inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-text-2 transition-colors hover:text-text">
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden />
            Back to Linkly
          </Link>
        </div>
      </div>
    </main>
  );
}
