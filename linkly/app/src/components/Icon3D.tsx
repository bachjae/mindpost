import {
  Bell as Bell_,
  BookOpen as BookOpen_,
  Brain,
  Calculator,
  CalendarBlank,
  Camera as Camera_,
  Cards,
  ChartBar,
  ChatCircle,
  Clock as Clock_,
  Crown as Crown_,
  Envelope,
  Flame as Flame_,
  Flask,
  Folder,
  GearSix,
  GlobeHemisphereWest,
  GraduationCap as GraduationCap_,
  House,
  Lightbulb as Lightbulb_,
  Lightning,
  Lock as Lock_,
  MagnifyingGlass,
  Medal,
  Microphone,
  NotePencil,
  Palette as Palette_,
  Play,
  Plus,
  PuzzlePiece,
  Shield as Shield_,
  Sparkle,
  SpeakerHigh,
  Target as Target_,
  TreeStructure,
  Trophy as Trophy_,
  User as User_,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon, IconWeight } from "@phosphor-icons/react";
import { cn } from "@/lib/util";

export type Icon3DName =
  | "bell"
  | "bolt"
  | "books"
  | "brain"
  | "bubble"
  | "bulb"
  | "calculator"
  | "flask"
  | "globe"
  | "calendar"
  | "camera"
  | "cap"
  | "cards"
  | "chart"
  | "clock"
  | "crown"
  | "diagram"
  | "flame"
  | "folder"
  | "gear"
  | "home"
  | "lock"
  | "mail"
  | "medal"
  | "mic"
  | "notes"
  | "palette"
  | "person"
  | "play"
  | "plus"
  | "puzzle"
  | "search"
  | "shield"
  | "spark"
  | "speaker"
  | "target"
  | "trophy";

/** Mindpost's one icon style: a quiet line glyph in the colour of the text around it, inset in its box. Decorative: the words beside it, or the control's label, say the same. */
const GLYPH: Record<Icon3DName, Icon> = {
  bell: Bell_,
  bolt: Lightning,
  books: BookOpen_,
  brain: Brain,
  bubble: ChatCircle,
  bulb: Lightbulb_,
  calculator: Calculator,
  flask: Flask,
  globe: GlobeHemisphereWest,
  calendar: CalendarBlank,
  camera: Camera_,
  cap: GraduationCap_,
  cards: Cards,
  chart: ChartBar,
  clock: Clock_,
  crown: Crown_,
  diagram: TreeStructure,
  flame: Flame_,
  folder: Folder,
  gear: GearSix,
  home: House,
  lock: Lock_,
  mail: Envelope,
  medal: Medal,
  mic: Microphone,
  notes: NotePencil,
  palette: Palette_,
  person: User_,
  play: Play,
  plus: Plus,
  puzzle: PuzzlePiece,
  search: MagnifyingGlass,
  shield: Shield_,
  spark: Sparkle,
  speaker: SpeakerHigh,
  target: Target_,
  trophy: Trophy_,
};

export function Icon3D({ name, className, weight = "regular" }: { name: Icon3DName; className?: string; weight?: IconWeight }) {
  const Glyph = GLYPH[name];
  return (
    <span aria-hidden className={cn("pointer-events-none inline-flex shrink-0 select-none items-center justify-center", className)}>
      <Glyph weight={weight} className="size-[72%]" />
    </span>
  );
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
    return <Icon3D name={name} className={cn(className ?? "size-5", "[&>svg]:size-full")} />;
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
