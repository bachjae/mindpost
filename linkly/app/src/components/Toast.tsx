"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Sparkles } from "@/components/Icon3D";
import { typeset } from "@/lib/util";

type Toast = { id: number; text: string; tone: "info" | "good" | "bad" };
const Ctx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text: typeset(text), tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {toasts.map((t) => {
          const borderTone =
            t.tone === "good"
              ? "border-good/35"
              : t.tone === "bad"
                ? "border-bad/35"
                : "border-border-strong";
          const iconTone =
            t.tone === "good"
              ? "text-good"
              : t.tone === "bad"
                ? "text-bad"
                : "text-accent";
          const Icon = t.tone === "good" ? CheckCircle2 : t.tone === "bad" ? AlertCircle : Sparkles;
          return (
            <div
              key={t.id}
              role={t.tone === "bad" ? "alert" : "status"}
              className={`animate-pop-in glass pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl border ${borderTone} px-4 py-2.5 text-text shadow-[var(--shadow-lift)]`}
            >
              <Icon className={`size-4 shrink-0 ${iconTone}`} aria-hidden="true" />
              <span className="ui text-[0.875rem] font-medium leading-snug">{t.text}</span>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
