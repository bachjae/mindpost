import Link from "next/link";
import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import { Art3D } from "@/components/Art3D";
import { HeroStage } from "./HeroStage";
import "./hero.css";

/** The first screen, and only that: `next` is the id of the section below it. */
export function Hero({ next }: { next: string }) {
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
        <p className="text-text-2 hero-lead">
          Stickwell turns notes, slides, recordings and YouTube videos into study guides and quick questions, then brings them back until they stick.
        </p>
        <Link href="/home" className="inline-flex items-center justify-center rounded-full bg-primary font-medium text-on-primary transition-colors hover:bg-primary-hover hero-start">
          Start with your notes
        </Link>
        <p className="text-muted hero-note">Free in beta. No account needed.</p>
      </div>
      <HeroStage />
      <a href={`#${next}`} aria-label="See more" className="frost text-text-2 transition-colors hover:text-text hero-cue">
        <CaretDown aria-hidden />
      </a>
    </section>
  );
}
