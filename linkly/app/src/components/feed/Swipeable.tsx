"use client";
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/util";

export type SwipeDir = "left" | "right";

/**
 * Tactile swipeable card surface. Vertical gestures pass through to the feed scroller;
 * horizontal drag tilts the card with specular emerald/rose verdict stamps.
 */
export function Swipeable({
  enabled,
  onSwipe,
  left,
  right,
  children,
  className,
  controlRef,
}: {
  /** Set to a function that flings the card, for buttons and arrow keys. */
  controlRef?: MutableRefObject<((dir: SwipeDir) => void) | null>;
  enabled: boolean;
  onSwipe: (dir: SwipeDir) => void;
  left: string;
  right: string;
  children: ReactNode;
  className?: string;
}) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [flying, setFlying] = useState<SwipeDir | null>(null);
  const start = useRef<{ x: number; y: number; id: number; horizontal: boolean | null } | null>(null);
  const threshold = 90;

  const commit = (dir: SwipeDir) => {
    if (flying) return;
    setFlying(dir);
    if (typeof navigator !== "undefined") navigator.vibrate?.(12);
    setTimeout(() => {
      onSwipe(dir);
      setFlying(null);
      setDx(0);
    }, 260);
  };

  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = enabled ? commit : null;
    return () => {
      controlRef.current = null;
    };
  });

  const shown = flying ? (flying === "right" ? 700 : -700) : dx;
  const tilt = Math.max(-1, Math.min(1, shown / 300));

  return (
    <div
      className={cn("relative touch-pan-y select-none", className)}
      style={{
        transform: `translateX(${shown}px) rotate(${tilt * 8}deg)`,
        transition: dragging && !flying ? "none" : "transform 0.26s cubic-bezier(.2,.8,.2,1)",
      }}
      onPointerDown={(e) => {
        if (!enabled || flying || (e.target as HTMLElement).closest("a, input, textarea, select, [data-noswipe]")) return;
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;
        if (s.horizontal === null && Math.hypot(mx, my) > 8) {
          s.horizontal = Math.abs(mx) > Math.abs(my);
          if (s.horizontal) {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            setDragging(true);
          } else start.current = null;
        }
        if (s.horizontal) setDx(mx);
      }}
      onPointerUp={() => {
        const s = start.current;
        start.current = null;
        setDragging(false);
        if (!s?.horizontal) return;
        if (dx > threshold) commit("right");
        else if (dx < -threshold) commit("left");
        else setDx(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDragging(false);
        setDx(0);
      }}
    >
      {children}
      <span
        aria-hidden="true"
        className="ui pointer-events-none absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-lg border border-[#10b981]/50 bg-[#10b981]/15 px-3 py-1 text-[0.8125rem] font-semibold text-[#10b981] backdrop-blur-md"
        style={{ opacity: Math.max(0, Math.min(1, shown / threshold)), transform: "rotate(-6deg)" }}
      >
        <Check className="size-3.5" strokeWidth={2.75} />
        {right}
      </span>
      <span
        aria-hidden="true"
        className="ui pointer-events-none absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-lg border border-[#f43f5e]/50 bg-[#f43f5e]/15 px-3 py-1 text-[0.8125rem] font-semibold text-[#f43f5e] backdrop-blur-md"
        style={{ opacity: Math.max(0, Math.min(1, -shown / threshold)), transform: "rotate(6deg)" }}
      >
        <X className="size-3.5" strokeWidth={2.75} />
        {left}
      </span>
    </div>
  );
}
