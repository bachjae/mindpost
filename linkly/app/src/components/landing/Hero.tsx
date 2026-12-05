import Link from "next/link";
import { FilePdf, Microphone, NotePencil, Presentation, YoutubeLogo } from "@phosphor-icons/react/dist/ssr";
import { Art3D } from "@/components/Art3D";
import "./hero.css";

const SOURCES = [
  { Icon: NotePencil, label: "Notes" },
  { Icon: FilePdf, label: "PDFs" },
  { Icon: Presentation, label: "Slides" },
  { Icon: Microphone, label: "Lectures" },
  { Icon: YoutubeLogo, label: "YouTube" },
];

/** The first screen, and only that: the words, centered, and one quiet line of what it takes in. The app preview is the next section. */
export function Hero() {
  return (
    <section className="hero">
      <div className="hero-words">
        <div className="hero-title">
          <Art3D name="globe" eager className="hero-floater hero-left" />
          <Art3D name="mic" eager className="hero-floater hero-right" />
          <h1>
            <span className="block text-muted">Study from</span> your own notes.
          </h1>
        </div>
        <p className="text-text-2 hero-lead">Mindpost turns notes, slides, recordings and YouTube videos into study guides and quick questions, then brings them back until they stick.</p>
        <Link href="/home" className="inline-flex items-center justify-center rounded-full bg-primary font-medium text-on-primary transition-colors hover:bg-primary-hover hero-start">
          Start with your notes
        </Link>
        <p className="text-muted hero-note">Free in beta. No account needed.</p>
        <ul aria-label="Works with" className="hero-sources">
          {SOURCES.map(({ Icon, label }) => (
            <li key={label}>
              <Icon aria-hidden weight="regular" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
