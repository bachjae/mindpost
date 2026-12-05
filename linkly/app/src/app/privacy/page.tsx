import { LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      current="privacy"
      title="Privacy"
      updated="December 5, 2026"
      intro={
        <p>
          <strong className="font-medium text-text">This is a beta draft.</strong> It will be reviewed by a lawyer before Stickwell charges money or shows ads. We wrote it in plain words and tried to
          be honest about what really happens.
        </p>
      }
    >
      <LegalSection title="Who we are">
        <p>Stickwell is an independent beta side project. It is free, has no ads, and takes no payments yet.</p>
      </LegalSection>

      <LegalSection title="Age requirement">
        <p>
          You must be 18 or older to use Stickwell during the beta, because our AI provider&apos;s terms require adult users. Under-18s may not use it. We do not knowingly collect data from minors. If
          we learn we have, we delete it.
        </p>
      </LegalSection>

      <LegalSection title="Without an account">
        <p>Your notes, maps, and progress are stored only in your browser on your device (IndexedDB). They do not reach our database. Clearing your site data deletes them.</p>
      </LegalSection>

      <LegalSection title="With an account">
        <p>You can sign in with Google or an emailed sign-in link, handled by Supabase. If you do:</p>
        <ul className="list-disc space-y-1.5 pl-5 text-text-2">
          <li>Your notebooks, maps, progress, and profile settings are stored in our database, hosted by Supabase in the US region.</li>
          <li>We use your email address to sign you in. If you opt in, we also send a daily study reminder email with a one-click unsubscribe.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Scroll guard reminders">
        <p>
          The apps you pick (like TikTok) are saved with your settings and only used to word the reminders. On the website, Stickwell can&apos;t see which apps you open: the &quot;catch me when I open
          them&quot; option runs in your phone&apos;s own automation app. If you turn on reminders for a device, we store that device&apos;s push address (from your browser&apos;s push service), your
          time zone, the reminder times, the app names, and (for guests) the dates your reviews are due, so the reminder can say how many are waiting. Turning reminders off deletes this. In the
          Android app, if you allow usage access, the app checks which app is open on your phone so it can step in before the ones you picked. That check stays on your phone and is never sent to us.
        </p>
      </LegalSection>

      <LegalSection title="AI processing (Google Gemini API)">
        <p>
          To extract concepts, ask and grade questions, chat, summarize, and read handwriting, Stickwell sends the relevant note text, your answers, and uploaded images (or, for a study set from a
          topic, the topic you typed) to Google&apos;s Gemini API, which runs Google&apos;s Gemma or Gemini models. We send only what is needed for that request.
        </p>
        <p className="mt-3 leading-relaxed text-text-2">
          So that questions and explanations fit you, a request about a notebook also carries a short note worked out from your progress in it: ideas you know or miss, mix-ups you have had, how you
          like things explained, and your exam date. It is not stored anywhere else.
        </p>
        <p className="mt-3 leading-relaxed text-text-2">
          If you run Stickwell yourself with a local model (Ollama or on-device WebGPU), that content stays on your own device and never reaches Google. Settings → About shows which AI is in use.
        </p>
        <p className="mt-3 leading-relaxed text-text-2">Uploaded files and images are processed to extract text and are not stored by Stickwell. Only the extracted text is kept in your notebook.</p>
        <p className="mt-3 leading-relaxed text-text-2">If you add a YouTube link, the link is sent to Google&apos;s Gemini API, which reads the public video, and to YouTube to look up its title.</p>
        <p className="mt-3 leading-relaxed text-text-2">
          Google&apos;s handling of that content is governed by Google&apos;s Gemini API terms. <strong className="font-semibold text-text">Important:</strong> during the beta we use the free Gemini
          tier, which may allow Google to use submitted content to improve its products. Please do not upload sensitive personal information. We plan to move to a paid Gemini tier before public launch
          so your content is not used to train Google&apos;s models, but that has not happened yet.
        </p>
      </LegalSection>

      <LegalSection title="What we do not do">
        <ul className="list-disc space-y-1.5 pl-5 text-text-2">
          <li>We do not sell your data.</li>
          <li>We do not use your notes to train AI models ourselves.</li>
          <li>We use no advertising trackers and no analytics cookies.</li>
          <li>We only use essential storage: your sign-in session (Supabase auth) and on-device storage so the app works.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Sharing">
        <p>
          If you create a share link, anyone with the link can view that notebook&apos;s maps and notes text. They cannot see your progress, answers, or myth cards. You can remove shares by deleting
          the notebook or your account.
        </p>
      </LegalSection>

      <LegalSection title="Your controls and rights">
        <ul className="list-disc space-y-1.5 pl-5 text-text-2">
          <li>Export all your data as JSON from Settings.</li>
          <li>Delete any notebook.</li>
          <li>Delete your account and all data. This is immediate and permanent.</li>
          <li>Like GDPR and CCPA rights: access, correction, deletion, and portability. Contact us to use any of them.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Retention">
        <p>We keep your data until you delete it. When you delete your account, it is removed immediately from the live database. Backups are kept for a limited time by our host.</p>
      </LegalSection>

      <LegalSection title="Who hosts and processes data">
        <ul className="list-disc space-y-1.5 pl-5 text-text-2">
          <li>The app is hosted on Vercel.</li>
          <li>Database and sign-in are on Supabase.</li>
          <li>AI is provided by Google (Gemini API), or by a model on your own device if you run Stickwell locally.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If we change this policy, we will announce it in the app.</p>
      </LegalSection>

      <LegalSection title="Contact">
        <p className="mono mt-2.5 text-[0.875rem] text-text-2">
          <a href="mailto:bachjae08@gmail.com" className="underline-offset-4 hover:underline">
            bachjae08@gmail.com
          </a>
        </p>
      </LegalSection>
    </LegalPage>
  );
}
