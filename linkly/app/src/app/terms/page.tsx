import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage
      current="terms"
      title="Terms of use"
      updated="December 5, 2026"
      intro={
        <p>
          <strong className="font-medium text-text">This is a beta draft.</strong> It will be reviewed by a lawyer before Mindpost charges money or shows ads. Until then, these are our plain-language
          ground rules.
        </p>
      }
    >
      <LegalSection title="The beta">
        <p>Mindpost is a free, independent beta project. It is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, with no warranty of any kind. Things may break, change, or disappear.</p>
      </LegalSection>

      <LegalSection title="Who can use it">
        <p>
          You must be 18 or older during the beta. See our{" "}
          <Link href="/privacy" className="font-medium text-text underline underline-offset-3 hover:text-accent">
            Privacy policy
          </Link>{" "}
          for how your data is handled.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>Please do not:</p>
        <ul className="list-disc space-y-1.5 pl-5 text-text-2">
          <li>Upload illegal content.</li>
          <li>Upload other people&apos;s copyrighted material that you do not have the rights to use.</li>
          <li>Abuse the service or use automated scraping.</li>
          <li>Use Memo, the AI tutor, to cheat on live graded exams.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your content">
        <p>You own your notes. You give Mindpost only the permission needed to store and process them to run the service for you.</p>
      </LegalSection>

      <LegalSection title="AI can be wrong">
        <p>Memo, the tutor, is powered by AI and can make mistakes. Verify important things with your course materials. It labels answers that aren&apos;t from your notes.</p>
      </LegalSection>

      <LegalSection title="Suspension">
        <p>We may suspend accounts that abuse the service.</p>
      </LegalSection>

      <LegalSection title="Limitation of liability">
        <p>To the extent permitted by law, Mindpost and its maker are not liable for any losses or damages arising from your use of the beta, including lost data or incorrect AI output.</p>
      </LegalSection>

      <LegalSection title="Stopping">
        <p>You can stop using Mindpost at any time and delete your data, including your whole account, from Settings.</p>
      </LegalSection>

      <LegalSection title="Governing law">
        <p>These terms are governed by the laws of the State of Nebraska, United States.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>We may update these terms. We will announce changes in the app.</p>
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
