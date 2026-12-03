import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ShieldCheck } from "@/components/Icon3D";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <main
      className="plain bg-bg min-h-dvh pb-20"
    >
      <header className="border-b border-border bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/" className="ui inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-text-2 transition-colors hover:text-text">
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden />
            Linkly
          </Link>
          <div className="ui flex items-center gap-3 text-[0.8125rem]">
            <span className="font-semibold text-text">Privacy</span>
            <span className="text-muted">·</span>
            <Link href="/terms" className="text-text-2 transition-colors hover:text-text">
              Terms
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 pt-10 sm:pt-14">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="mono inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-accent">
            <ShieldCheck className="size-3.5" strokeWidth={2} aria-hidden />
            Legal · Privacy Policy
          </span>
          <span className="mono text-[0.75rem] text-muted">Last updated: November 2, 2026</span>
        </div>

        <h1 className="mt-4 text-[2rem] tracking-[-0.035em] sm:text-[2.5rem]">Privacy</h1>

        <div className="sheet mt-6 border-border-strong p-5">
          <p className="text-[0.9375rem] leading-relaxed text-text-2">
            <strong className="font-semibold text-text">This is a beta draft.</strong> It will be reviewed by a lawyer
            before Linkly charges money or shows ads. We wrote it in plain words
            and tried to be honest about what really happens.
          </p>
        </div>

        <div className="sheet mt-6 divide-y divide-border p-6 sm:p-8">
          <section className="pb-6">
            <h2 className="text-[1.0625rem]">Who we are</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              Linkly is an independent beta side project. It is free, has no ads, and
              takes no payments yet.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Age requirement</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              You must be 18 or older to use Linkly during the beta, because our AI
              provider&apos;s terms require adult users. Under-18s may not use it. We
              do not knowingly collect data from minors. If we learn we have, we
              delete it.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Without an account</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              Your notes, maps, and progress are stored only in your browser on your
              device (IndexedDB). They do not reach our database. Clearing your site
              data deletes them.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">With an account</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              You can sign in with Google or an emailed sign-in link, handled by
              Supabase. If you do:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-text-2">
              <li>
                Your notebooks, maps, progress, and profile settings are stored in our
                database, hosted by Supabase in the US region.
              </li>
              <li>
                We use your email address to sign you in. If you opt in, we also send
                a daily study reminder email with a one-click unsubscribe.
              </li>
            </ul>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Scroll guard reminders</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              The apps you pick (like TikTok) are saved with your settings and only
              used to word the reminders. On the website, Linkly can&apos;t see which
              apps you open: the &quot;catch me when I open them&quot; option runs in
              your phone&apos;s own automation app. If you turn on reminders for a device,
              we store that device&apos;s push address (from your browser&apos;s push
              service), your time zone, the reminder times, the app names, and (for
              guests) the dates your reviews are due, so the reminder can say how many
              are waiting. Turning reminders off deletes this. In the Android app, if
              you allow usage access, the app checks which app is open on your phone
              so it can step in before the ones you picked. That check stays on your
              phone and is never sent to us.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">AI processing (Google Gemini API)</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              To extract concepts, ask and grade questions, chat, summarize, and read
              handwriting, Linkly sends the relevant note text, your answers, and
              uploaded images (or, for a study set from a topic, the topic you typed) to
              Google&apos;s Gemini API, which runs Google&apos;s
              Gemma or Gemini models. We send only what is needed for that request.
            </p>
            <p className="mt-3 leading-relaxed text-text-2">
              So that questions and explanations fit you, a request about a notebook also carries a short note worked
              out from your progress in it: ideas you know or miss, mix-ups you have had, how you like things explained,
              and your exam date. It is not stored anywhere else.
            </p>
            <p className="mt-3 leading-relaxed text-text-2">
              If you run Linkly yourself with a local model (Ollama or on-device WebGPU), that content
              stays on your own device and never reaches Google.
              Settings → About shows which AI is in use.
            </p>
            <p className="mt-3 leading-relaxed text-text-2">
              Uploaded files and images are processed to extract text and are not
              stored by Linkly. Only the extracted text is kept in your notebook.
            </p>
            <p className="mt-3 leading-relaxed text-text-2">
              If you add a YouTube link, the link is sent to Google&apos;s Gemini API, which reads the public video, and to
              YouTube to look up its title.
            </p>
            <p className="mt-3 leading-relaxed text-text-2">
              Google&apos;s handling of that content is governed by Google&apos;s
              Gemini API terms. <strong className="font-semibold text-text">Important:</strong> during the beta we use the
              free Gemini tier, which may allow Google to use submitted content to
              improve its products. Please do not upload sensitive personal
              information. We plan to move to a paid Gemini tier before public launch
              so your content is not used to train Google&apos;s models, but that has
              not happened yet.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">What we do not do</h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-text-2">
              <li>We do not sell your data.</li>
              <li>We do not use your notes to train AI models ourselves.</li>
              <li>We use no advertising trackers and no analytics cookies.</li>
              <li>
                We only use essential storage: your sign-in session (Supabase auth)
                and on-device storage so the app works.
              </li>
            </ul>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Sharing</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              If you create a share link, anyone with the link can view that
              notebook&apos;s maps and notes text. They cannot see your progress,
              answers, or myth cards. You can remove shares by deleting the notebook
              or your account.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Your controls and rights</h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-text-2">
              <li>Export all your data as JSON from Settings.</li>
              <li>Delete any notebook.</li>
              <li>Delete your account and all data. This is immediate and permanent.</li>
              <li>
                Like GDPR and CCPA rights: access, correction, deletion, and
                portability. Contact us to use any of them.
              </li>
            </ul>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Retention</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              We keep your data until you delete it. When you delete your account, it
              is removed immediately from the live database. Backups are kept for a
              limited time by our host.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Who hosts and processes data</h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-text-2">
              <li>The app is hosted on Vercel.</li>
              <li>Database and sign-in are on Supabase.</li>
              <li>AI is provided by Google (Gemini API), or by a model on your own device if you run Linkly locally.</li>
            </ul>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Changes</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              If we change this policy, we will announce it in the app.
            </p>
          </section>

          <section className="pt-6">
            <h2 className="text-[1.0625rem]">Contact</h2>
            <p className="mono mt-2.5 text-[0.875rem] text-text-2">
              privacy@linkly.app <span className="font-sans text-muted">(placeholder: set a real inbox before public launch)</span>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
