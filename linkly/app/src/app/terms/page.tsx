import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <main
      className="min-h-dvh pb-20"
      style={{
        backgroundImage: "radial-gradient(55% 30% at 50% 0%, var(--accent-soft), transparent 70%)",
      }}
    >
      <header className="border-b border-border bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
          <Link href="/" className="ui inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-text-2 transition-colors hover:text-text">
            <ArrowLeft className="size-3.5" strokeWidth={2} aria-hidden />
            Linkly
          </Link>
          <div className="ui flex items-center gap-3 text-[0.8125rem]">
            <Link href="/privacy" className="text-text-2 transition-colors hover:text-text">
              Privacy
            </Link>
            <span className="text-muted">·</span>
            <span className="font-semibold text-text">Terms</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 pt-10 sm:pt-14">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="mono inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.07em] text-accent">
            <FileText className="size-3.5" strokeWidth={2} aria-hidden />
            Legal · Terms of Service
          </span>
          <span className="mono text-[0.75rem] text-muted">Last updated: October 30, 2026</span>
        </div>

        <h1 className="mt-4 text-[2rem] tracking-[-0.035em] sm:text-[2.5rem]">Terms</h1>

        <div className="sheet mt-6 border-border-strong p-5">
          <p className="text-[0.9375rem] leading-relaxed text-text-2">
            <strong className="font-semibold text-text">This is a beta draft.</strong> It will be reviewed by a lawyer
            before Linkly charges money or shows ads. Until then, these are our
            plain-language ground rules.
          </p>
        </div>

        <div className="sheet mt-6 divide-y divide-border p-6 sm:p-8">
          <section className="pb-6">
            <h2 className="text-[1.0625rem]">The beta</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              Linkly is a free, independent beta project. It is provided &ldquo;as
              is&rdquo; and &ldquo;as available&rdquo;, with no warranty of any kind.
              Things may break, change, or disappear.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Who can use it</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              You must be 18 or older during the beta. See our{" "}
              <Link href="/privacy" className="font-medium text-text underline underline-offset-3 hover:text-accent">
                Privacy page
              </Link>{" "}
              for how your data is handled.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Acceptable use</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">Please do not:</p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-text-2">
              <li>Upload illegal content.</li>
              <li>
                Upload other people&apos;s copyrighted material that you do not have
                the rights to use.
              </li>
              <li>Abuse the service or use automated scraping.</li>
              <li>Use the tutor to cheat on live graded exams.</li>
            </ul>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Your content</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              You own your notes. You give Linkly only the permission needed to store
              and process them to run the service for you.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">AI can be wrong</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              The tutor is powered by AI and can make mistakes. Verify important things
              with your course materials. It labels answers that aren&apos;t from
              your notes.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Suspension</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              We may suspend accounts that abuse the service.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Limitation of liability</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              To the extent permitted by law, Linkly and its maker are not liable for
              any losses or damages arising from your use of the beta, including lost
              data or incorrect AI output.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Stopping</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              You can stop using Linkly at any time and delete your data, including
              your whole account, from Settings.
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Governing law</h2>
            <p className="mono mt-2.5 text-[0.875rem] text-muted">
              [to be set before launch]
            </p>
          </section>

          <section className="py-6">
            <h2 className="text-[1.0625rem]">Changes</h2>
            <p className="mt-2.5 leading-relaxed text-text-2">
              We may update these terms. We will announce changes in the app.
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
