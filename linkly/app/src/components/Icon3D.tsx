import { cn } from "@/lib/util";

export type Icon3DName =
  | "bell" | "bolt" | "books" | "brain" | "bubble" | "bulb" | "calculator" | "flask" | "globe" | "calendar" | "camera" | "cap" | "cards" | "chart" | "clock" | "crown" | "diagram" | "flame" | "folder" | "gear"
  | "home" | "lock" | "mail" | "medal" | "mic" | "notes" | "palette" | "person" | "play" | "plus" | "puzzle" | "search" | "shield" | "spark" | "speaker" | "target" | "trophy";

/** A small rendered icon (HANDOFF/art/render.cjs, icon mode). Decorative: the words beside it, or the control's label, say the same. */
export function Icon3D({ name, className }: { name: Icon3DName; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- small static webp, also served by the offline app build
  return <img src={`/icons3d/${name}.webp`} alt="" width={192} height={192} decoding="async" draggable={false} className={cn("pointer-events-none shrink-0 select-none object-contain", className)} />;
}

/** Stand-ins for line icons that name a subject or feature. Small controls (close, arrows, ticks) stay as lines. */
export interface FeatureIconProps {
  className?: string;
  strokeWidth?: number;
  "aria-hidden"?: boolean | "true" | "false";
}
export type FeatureIcon = (p: FeatureIconProps) => React.ReactNode;
const make = (name: Icon3DName): FeatureIcon =>
  function Feature({ className }: FeatureIconProps) {
    return <Icon3D name={name} className={cn(className ?? "size-5", "scale-[1.4]")} />;
  };

export const Award = make("medal");
export const BarChart3 = make("chart");
export const Bell = make("bell");
export const BookMarked = make("books");
export const BookOpen = make("books");
export const BookOpenText = make("books");
export const Calendar = make("calendar");
export const CalendarClock = make("calendar");
export const Camera = make("camera");
export const CircleHelp = make("bulb");
export const Clock = make("clock");
export const Crosshair = make("target");
export const Crown = make("crown");
export const Database = make("folder");
export const FileAudio = make("mic");
export const FilePlus2 = make("notes");
export const FileText = make("notes");
export const Flame = make("flame");
export const GraduationCap = make("cap");
export const HelpCircle = make("bulb");
export const Home = make("home");
export const Layers = make("cards");
export const Lightbulb = make("bulb");
export const ListChecks = make("notes");
export const Lock = make("lock");
export const Mail = make("mail");
export const MessageSquare = make("bubble");
export const Mic = make("mic");
export const Network = make("diagram");
export const NotebookText = make("notes");
export const Palette = make("palette");
export const Paperclip = make("folder");
export const PenLine = make("notes");
export const Puzzle = make("puzzle");
export const Settings = make("gear");
export const Shapes = make("diagram");
export const Shield = make("shield");
export const ShieldAlert = make("shield");
export const ShieldCheck = make("shield");
export const Sliders = make("gear");
export const Sparkles = make("spark");
export const Target = make("target");
export const Timer = make("clock");
export const TrendingUp = make("chart");
export const Trophy = make("trophy");
export const User = make("person");
export const Volume2 = make("speaker");
export const Zap = make("bolt");
export const ClipboardCheck = make("clock");
export const ClipboardList = make("clock");
export const Repeat = make("brain");
export const Repeat2 = make("brain");
