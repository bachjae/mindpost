"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lin } from "@/components/Lin";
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-4 py-10">
      <Lin size={88} mood={sent ? "celebrate" : "happy"} />
      <Card className="w-full space-y-4">
        <h1 className="font-display text-2xl font-bold">Welcome to Linkly</h1>
        {!enabled ? (
          <>
            <p className="text-text-2">Accounts are coming soon. Your notes are saved on this device.</p>
            <ButtonLink href="/home" className="w-full">Go to my notebooks</ButtonLink>
          </>
        ) : sent ? (
          <div role="status" className="space-y-2">
            <h2 className="text-lg font-bold">Check your inbox</h2>
            <p className="text-text-2">We sent a sign-in link to <strong>{email}</strong>. Open it on this device to continue.</p>
            <Button variant="ghost" onClick={() => setSent(false)}>Use a different email</Button>
          </div>
        ) : (
          <>
            <p className="text-text-2">Save your maps and streak across devices. Anything you made as a guest moves into your account automatically.</p>
            {googleOn && (
              <>
                <Button variant="secondary" size="lg" className="w-full" onClick={google} disabled={busy !== null}>
                  {busy === "google" ? <Spinner /> : null} Continue with Google
                </Button>
                <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
                  <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
                </div>
              </>
            )}
            <form onSubmit={magic} className="space-y-3">
              <label className="block text-sm font-semibold" htmlFor="email">Email</label>
              <Input id="email" type="email" required autoComplete="email" placeholder="you@school.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" className="w-full" disabled={busy !== null || !email.trim()}>
                {busy === "email" ? <Spinner /> : null} Email me a sign-in link
              </Button>
            </form>
            {error && (
              <p role="alert" className="rounded-xl border border-coral bg-coral-soft px-3 py-2 text-sm text-coral">{error}</p>
            )}
            <p className="text-xs text-muted">
              By continuing you confirm you&apos;re 18+ and agree to the{" "}
              <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          </>
        )}
      </Card>
      <Link href="/" className="text-sm text-text-2 underline">Back to Linkly</Link>
    </main>
  );
}
