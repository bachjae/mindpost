import Link from "next/link";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link href="/" className="text-sm text-text-2 hover:underline">
        ← Linkly
      </Link>
      <h1 className="mt-6 font-display text-4xl font-bold">Terms</h1>
      <p className="mt-3 text-sm text-text-2">Last updated: October 30, 2026</p>

      <div className="mt-6 rounded-2xl border border-border bg-surface-2 p-4">
        <p className="leading-relaxed">
          <strong>This is a beta draft.</strong> It will be reviewed by a lawyer
          before Linkly charges money or shows ads. Until then, these are our
          plain-language ground rules.
        </p>
      </div>

      <h2 className="mt-10 text-xl font-bold">The beta</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Linkly is a free, independent beta project. It is provided &ldquo;as
        is&rdquo; and &ldquo;as available&rdquo;, with no warranty of any kind.
        Things may break, change, or disappear.
      </p>

      <h2 className="mt-10 text-xl font-bold">Who can use it</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You must be 18 or older during the beta. See our{" "}
        <Link href="/privacy" className="underline">
          Privacy page
        </Link>{" "}
        for how your data is handled.
      </p>

      <h2 className="mt-10 text-xl font-bold">Acceptable use</h2>
      <p className="mt-3 leading-relaxed text-text-2">Please do not:</p>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>Upload illegal content.</li>
        <li>
          Upload other people&apos;s copyrighted material that you do not have
          the rights to use.
        </li>
        <li>Abuse the service or use automated scraping.</li>
        <li>Use Lin to cheat on live graded exams.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Your content</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You own your notes. You give Linkly only the permission needed to store
        and process them to run the service for you.
      </p>

      <h2 className="mt-10 text-xl font-bold">AI can be wrong</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Lin is powered by AI and can make mistakes. Verify important things
        with your course materials. Lin labels answers that aren&apos;t from
        your notes.
      </p>

      <h2 className="mt-10 text-xl font-bold">Suspension</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        We may suspend accounts that abuse the service.
      </p>

      <h2 className="mt-10 text-xl font-bold">Limitation of liability</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        To the extent permitted by law, Linkly and its maker are not liable for
        any losses or damages arising from your use of the beta, including lost
        data or incorrect AI output.
      </p>

      <h2 className="mt-10 text-xl font-bold">Stopping</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You can stop using Linkly at any time and delete your data, including
        your whole account, from Settings.
      </p>

      <h2 className="mt-10 text-xl font-bold">Governing law</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        [to be set before launch]
      </p>

      <h2 className="mt-10 text-xl font-bold">Changes</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        We may update these terms. We will announce changes in the app.
      </p>

      <h2 className="mt-10 text-xl font-bold">Contact</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        privacy@linkly.app (placeholder: set a real inbox before public launch)
      </p>
    </main>
  );
}
