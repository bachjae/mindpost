import {
  Activity, Apple, Atom, Banknote, Battery, Binary, Bird, Bone, BookOpen, Box, Brain, Bug, Building2, Calculator, Calendar, Candy, CircleDot, Clock, Cloud, CloudRain,
  Code, Cog, Coins, Cpu, Crown, Database, Dna, Droplets, Eye, Factory, Filter, Fish, Flame, FlaskConical, Gauge, Gavel, GitBranch, Globe, Grid3x3, Hammer, Handshake,
  HeartPulse, Key, Landmark, Languages, Layers, Leaf, Lightbulb, Lock, Magnet, Map, Microscope, Mountain, Music, Network, Orbit, Palette, Percent, PiggyBank, Pill, Plug,
  Receipt, Recycle, Rocket, Ruler, Scale, Scroll, Server, Shapes, Shield, Ship, Sigma, Snowflake, Sprout, Sun, Swords, Target, Telescope, TestTube, Thermometer, Trees,
  TrendingDown, TrendingUp, Triangle, Truck, User, Users, Vote, Wallet, Waves, Wheat, Wifi, Wind, Workflow, Zap, type LucideIcon,
} from "lucide-react";
import { resolveIcon } from "@/lib/icons";

const MAP: Record<string, LucideIcon> = {
  sun: Sun, droplets: Droplets, leaf: Leaf, wind: Wind, cloud: Cloud, "cloud-rain": CloudRain, snowflake: Snowflake, waves: Waves, flame: Flame, thermometer: Thermometer,
  zap: Zap, atom: Atom, magnet: Magnet, shield: Shield, layers: Layers, "grid-3x3": Grid3x3, ruler: Ruler, "flask-conical": FlaskConical, "test-tube": TestTube, candy: Candy,
  dna: Dna, microscope: Microscope, "heart-pulse": HeartPulse, brain: Brain, bone: Bone, pill: Pill, eye: Eye, sprout: Sprout, trees: Trees, bug: Bug, fish: Fish, bird: Bird,
  apple: Apple, wheat: Wheat, mountain: Mountain, globe: Globe, orbit: Orbit, telescope: Telescope, rocket: Rocket, gauge: Gauge, battery: Battery, activity: Activity,
  scale: Scale, coins: Coins, banknote: Banknote, receipt: Receipt, wallet: Wallet, "piggy-bank": PiggyBank, landmark: Landmark, "building-2": Building2, factory: Factory,
  truck: Truck, ship: Ship, handshake: Handshake, "trending-up": TrendingUp, "trending-down": TrendingDown, percent: Percent, calculator: Calculator, sigma: Sigma,
  triangle: Triangle, binary: Binary, code: Code, cpu: Cpu, database: Database, server: Server, network: Network, wifi: Wifi, plug: Plug, lock: Lock, key: Key, users: Users,
  user: User, vote: Vote, gavel: Gavel, crown: Crown, swords: Swords, scroll: Scroll, calendar: Calendar, clock: Clock, map: Map, languages: Languages, music: Music,
  palette: Palette, "book-open": BookOpen, lightbulb: Lightbulb, target: Target, filter: Filter, recycle: Recycle, hammer: Hammer, cog: Cog, workflow: Workflow,
  "git-branch": GitBranch, shapes: Shapes, box: Box,
};

/** The line drawing for one idea in a diagram. */
export function IdeaIcon({ item, className }: { item: { label: string; detail?: string; icon?: string }; className?: string }) {
  const Icon = MAP[resolveIcon(item)] ?? CircleDot;
  return <Icon className={className} strokeWidth={1.5} aria-hidden />;
}
