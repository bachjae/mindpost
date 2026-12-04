"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Art3D } from "@/components/Art3D";
import { Icon3D } from "@/components/Icon3D";
import { Logo } from "@/components/AppShell";
import { pillButton } from "@/components/SettingRow";
import { Button, ButtonLink, Spinner } from "@/components/ui";
import { cloudEnabled, getSupabase, googleSignInEnabled } from "@/lib/supabase";
import { useLinkly } from "@/lib/store/StoreProvider";
import { cn } from "@/lib/util";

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
    <main className="plain bg-bg relative flex min-h-dvh items-center justify-center overflow-x-clip px-5 py-5 lg:px-12 lg:py-8 tiny:py-5">
      <div className="mx-auto grid w-full max-w-[26rem] items-center sm:max-w-[32rem] lg:max-w-[64rem] lg:grid-cols-[1fr_1fr] lg:gap-14 xl:gap-20">
        <Art3D name="books" eager className="hidden w-full lg:block lg:max-h-[min(32rem,74dvh)]" />

        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label="Stickwell home" className="inline-flex h-10 items-center">
              <Logo />
            </Link>
            <Link href="/" className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[0.875rem] font-medium text-text-2 transition-colors hover:text-text">
              <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
              Back to Stickwell
            </Link>
          </div>
          <Art3D name="books" eager className={cn("-ml-2 mt-2 h-32 w-auto sm:-mb-4 sm:h-72 lg:hidden", enabled && "max-sm:[@media(max-height:46rem)]:hidden")} />

          <div data-hue="0" className="lens page mt-3 rounded-[1.75rem] p-6 sm:p-8 lg:mt-5">
            <h1 className="text-[2.125rem] sm:text-[2.5rem]">Welcome to Stickwell</h1>

            {!enabled ? (
              <>
                <p className="mt-2 text-pretty text-text-2">Accounts aren&apos;t set up on this server yet. Your notes and progress are saved on this device.</p>
                <ButtonLink href="/home" className="mt-6 h-12! w-full rounded-full">
                  Go to my notebooks
                </ButtonLink>
              </>
            ) : sent ? (
              <div role="status" className="mt-4">
                <Icon3D name="mail" className="-ml-1 size-16" />
                <h2 className="serif mt-2 text-[1.5rem]">Check your inbox</h2>
                <p className="mt-1 text-text-2 [overflow-wrap:anywhere]">
                  We sent a sign-in link to <strong className="font-semibold text-text">{email}</strong>. Open it on this device.
                </p>
                <button type="button" onClick={() => setSent(false)} className={cn(pillButton, "mt-5 h-12! w-full")}>
                  Use a different email
                </button>
              </div>
            ) : (
              <>
                <p className="mt-2 text-pretty text-text-2">Keep your notebooks on every device. Notes you made here come with you.</p>
                {googleOn && (
                  <>
                    <button type="button" className={cn(pillButton, "mt-5 h-12! w-full")} onClick={google} disabled={busy !== null}>
                      {busy === "google" ? <Spinner /> : null} Continue with Google
                    </button>
                    <p className="mt-2 text-center text-[0.875rem] text-text-2" aria-hidden>
                      or
                    </p>
                  </>
                )}

                <form onSubmit={magic} className={googleOn ? "mt-2" : "mt-5"}>
                  <label className="sr-only" htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-12 w-full rounded-full bg-[var(--track)] px-5 text-[0.9375rem] text-text placeholder:text-muted"
                  />
                  <Button type="submit" className="mt-3 h-12! w-full rounded-full" disabled={busy !== null || !email.trim()}>
                    {busy === "email" ? <Spinner /> : null} Email me a sign-in link
                  </Button>
                </form>

                {error && (
                  <p role="alert" className="mt-3 text-[0.875rem] text-bad">
                    {error}
                  </p>
                )}

                <p className="mt-4 text-[0.8125rem] text-text-2">
                  By continuing you confirm you&apos;re 18 or over and agree to the{" "}
                  <Link href="/terms" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" className="text-text underline decoration-border-strong underline-offset-4 hover:decoration-text">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
