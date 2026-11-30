import Link from "next/link";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link href="/" className="text-sm text-text-2 hover:underline">
        ← Linkly
      </Link>
      <h1 className="mt-6 text-[1.75rem]">Privacy</h1>
      <p className="mt-3 text-sm text-text-2">Last updated: November 2, 2026</p>

      <div className="mt-6 rounded-2xl border border-border bg-surface-2 p-4">
        <p className="leading-relaxed">
          <strong>This is a beta draft.</strong> It will be reviewed by a lawyer
          before Linkly charges money or shows ads. We wrote it in plain words
          and tried to be honest about what really happens.
        </p>
      </div>

      <h2 className="mt-10 text-[1.0625rem]">Who we are</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Linkly is an independent beta side project. It is free, has no ads, and
        takes no payments yet.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">Age requirement</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        You must be 18 or older to use Linkly during the beta, because our AI
        provider&apos;s terms require adult users. Under-18s may not use it. We
        do not knowingly collect data from minors. If we learn we have, we
        delete it.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">Without an account</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        Your notes, maps, and progress are stored only in your browser on your
        device (IndexedDB). They do not reach our database. Clearing your site
        data deletes them.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">With an account</h2>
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

      <h2 className="mt-10 text-[1.0625rem]">Scroll guard reminders</h2>
      <p className="mt-3 leading-relaxed text-text-2">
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

      <h2 className="mt-10 text-[1.0625rem]">AI processing (Google Gemini API)</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        To extract concepts, ask and grade questions, chat, summarize, and read
        handwriting, Linkly sends the relevant note text, your answers, and
        uploaded images (or, for a study set from a topic, the topic you typed) to
        Google&apos;s Gemini API, which runs Google&apos;s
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

      <h2 className="mt-10 text-[1.0625rem]">What we do not do</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>We do not sell your data.</li>
        <li>We do not use your notes to train AI models ourselves.</li>
        <li>We use no advertising trackers and no analytics cookies.</li>
        <li>
          We only use essential storage: your sign-in session (Supabase auth)
          and on-device storage so the app works.
        </li>
      </ul>

      <h2 className="mt-10 text-[1.0625rem]">Sharing</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        If you create a share link, anyone with the link can view that
        notebook&apos;s maps and notes text. They cannot see your progress,
        answers, or myth cards. You can remove shares by deleting the notebook
        or your account.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">Your controls and rights</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>Export all your data as JSON from Settings.</li>
        <li>Delete any notebook.</li>
        <li>Delete your account and all data. This is immediate and permanent.</li>
        <li>
          Like GDPR and CCPA rights: access, correction, deletion, and
          portability. Contact us to use any of them.
        </li>
      </ul>

      <h2 className="mt-10 text-[1.0625rem]">Retention</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        We keep your data until you delete it. When you delete your account, it
        is removed immediately from the live database. Backups are kept for a
        limited time by our host.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">Who hosts and processes data</h2>
      <ul className="mt-3 list-disc pl-6 space-y-1 text-text-2">
        <li>The app is hosted on Vercel.</li>
        <li>Database and sign-in are on Supabase.</li>
        <li>AI is provided by Google (Gemini API), or by a model on your own computer if you run Linkly locally.</li>
      </ul>

      <h2 className="mt-10 text-[1.0625rem]">Changes</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        If we change this policy, we will announce it in the app.
      </p>

      <h2 className="mt-10 text-[1.0625rem]">Contact</h2>
      <p className="mt-3 leading-relaxed text-text-2">
        privacy@linkly.app (placeholder: set a real inbox before public launch)
      </p>
    </main>
  );
}
