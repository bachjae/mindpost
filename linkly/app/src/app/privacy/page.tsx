import Link from "next/link";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link href="/" className="text-sm text-text-2 hover:underline">
        ← Linkly
      </Link>
      <h1 className="mt-6 text-4xl">Privacy</h1>
      <p className="mt-3 text-sm text-text-2">Last updated: November 2, 2026</p>

      <div className="mt-6 rounded-2xl border border-border bg-surface-2 p-4">
        <p className="leading-relaxed">
          <strong>This is a beta draft.</strong> It will be reviewed by a lawyer
          before Linkly charges money or shows ads. We wrote it in plain words
          and tried to be honest about what really happens.
        </p>
      </div>

      <h2 className="mt-10 text-xl">Who we are</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Linkly is an independent beta side project. It is free, has no ads, and
        takes no payments yet.
      </p>

      <h2 className="mt-10 text-xl">Age requirement</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You must be 13 or older to use Linkly. We ask for a birth month and
        year once to check this and keep only a yes or no, never the date. We
        do not knowingly collect data from children under 13. If we learn we
        have, we delete it. Linkly has no ads, no tracking and no public
        profiles, for students of any age.
      </p>

      <h2 className="mt-10 text-xl">Without an account</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Your notes, maps, and progress are stored only in your browser on your
        device (IndexedDB). They do not reach our database. Clearing your site
        data deletes them.
      </p>

      <h2 className="mt-10 text-xl">With an account</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You can sign in with Google or an emailed sign-in link, handled by
        Supabase. If you do:
      </p>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>
          Your notebooks, maps, progress, and profile settings are stored in our
          database, hosted by Supabase in the US region.
        </li>
        <li>
          We use your email address to sign you in. If you opt in, we also send
          a daily study reminder email with a one-click unsubscribe.
        </li>
      </ul>

      <h2 className="mt-10 text-xl">AI on your own device</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Linkly can download an open AI model (Google&apos;s Gemma, released for
        anyone to run) into your browser. When it is turned on, concept
        extraction, questions, grading, chat, summaries and reading photos all
        run on your device, and recorded audio is turned into text on your
        device too. That content is not sent to us or to any AI company. The
        model files themselves are downloaded from Hugging Face, which sees
        your IP address like any website does. Settings shows which AI is in
        use and lets you remove the model.
      </p>

      <h2 className="mt-10 text-xl">AI processing (Google Gemini API)</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        If the on-device model is not turned on and this site has a hosted AI
        connected, the following applies.{" "}
        To extract concepts, ask and grade questions, chat, summarize, and read
        handwriting, Linkly sends the relevant note text, your answers, and
        uploaded images to Google&apos;s Gemini API, which runs Google&apos;s
        Gemma or Gemini models. We send only what is needed for that request.
      </p>
      <p className="mt-3 leading-relaxed text-text-2">
        If you run Linkly yourself with a local model (Ollama), that content
        goes to the model on your own computer instead and never reaches Google.
        Settings → About shows which AI is in use.
      </p>
      <p className="mt-3 leading-relaxed text-text-2">
        Uploaded files and images are processed to extract text and are not
        stored by Linkly. Only the extracted text is kept in your notebook.
      </p>
      <p className="mt-3 leading-relaxed text-text-2">
        Google&apos;s handling of that content is governed by Google&apos;s
        Gemini API terms. <strong>Important:</strong> during the beta we use the
        free Gemini tier, which may allow Google to use submitted content to
        improve its products. Please do not upload sensitive personal
        information. We plan to move to a paid Gemini tier before public launch
        so your content is not used to train Google&apos;s models, but that has
        not happened yet.
      </p>

      <h2 className="mt-10 text-xl">What we do not do</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>We do not sell your data.</li>
        <li>We do not use your notes to train AI models ourselves.</li>
        <li>We use no advertising trackers and no analytics cookies.</li>
        <li>
          We only use essential storage: your sign-in session (Supabase auth)
          and on-device storage so the app works.
        </li>
      </ul>

      <h2 className="mt-10 text-xl">Sharing</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        If you create a share link, anyone with the link can view that
        notebook&apos;s maps and notes text. They cannot see your progress,
        answers, or myth cards. You can remove shares by deleting the notebook
        or your account.
      </p>

      <h2 className="mt-10 text-xl">Your controls and rights</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>Export all your data as JSON from Settings.</li>
        <li>Delete any notebook.</li>
        <li>Delete your account and all data. This is immediate and permanent.</li>
        <li>
          Like GDPR and CCPA rights: access, correction, deletion, and
          portability. Contact us to use any of them.
        </li>
      </ul>

      <h2 className="mt-10 text-xl">Retention</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        We keep your data until you delete it. When you delete your account, it
        is removed immediately from the live database. Backups are kept for a
        limited time by our host.
      </p>

      <h2 className="mt-10 text-xl">Who hosts and processes data</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>The app is hosted on Vercel.</li>
        <li>Database and sign-in are on Supabase.</li>
        <li>AI runs on your own device (a downloaded Gemma model), or is provided by Google (Gemini API) when a hosted model is connected.</li>
      </ul>

      <h2 className="mt-10 text-xl">Changes</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        If we change this policy, we will announce it in the app.
      </p>

      <h2 className="mt-10 text-xl">Contact</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        privacy@linkly.app (placeholder: set a real inbox before public launch)
      </p>
    </main>
  );
}
