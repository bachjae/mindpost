import { Art3D, type Art3DName } from "@/components/Art3D";
import { ProgressArc } from "@/components/home/Cards";


const BOOKS: { art: Art3DName; hue: number; title: string; sub: string; ready: string }[] = [
  { art: "flask", hue: 1, title: "Photosynthesis", sub: "16 cards", ready: "4 ready" },
  { art: "calculator", hue: 3, title: "Economics", sub: "Exam in 12 days", ready: "3 ready" },
];

/** The pieces of home, overlapping, as one picture that scales to the room it is given. Nothing in it can be reached. */
export function HeroStage() {
  return (
    <div className="hero-stage">
      <p className="sr-only">A preview of Stickwell: today&rsquo;s progress at 72%, and notebooks for photosynthesis and economics.</p>
      <div aria-hidden className="hero-scene">
        <div className="hero-box">
          <div className="hero-main">
            <span className="disc bg-[var(--pop-4)] hero-sun" />
            <span className="disc bg-[var(--pop-2)] hero-moon" />
            <div className="frost hero-glass">
              <div className="hero-figures">
                <ProgressArc value={0.72} label="72% of today done" />
                <p className="serif hero-figure">72%</p>
                <p className="text-text-2 hero-today">
                  <span className="hero-full">18 done, </span>7 to practise<span className="hero-full">, about 3 min</span>
                </p>
                <span className="bg-primary text-on-primary hero-keep">Keep going</span>
              </div>
              <Art3D name="hero" eager className="hero-objects" />
            </div>
          </div>
          {BOOKS.map(({ art, hue, title, sub, ready }) => (
            <div key={title} data-hue={hue} className="lens hero-book">
              <span className="hero-cover">
                <Art3D name={art} eager />
              </span>
              <span className="hero-label">
                <span className="serif hero-name">{title}</span>
                <span className="text-text-2 hero-sub">{sub}</span>
                <span className="bg-[var(--badge)] tabular-nums text-[var(--badge-text)] hero-ready">{ready}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
