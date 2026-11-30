"use client";
import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; text: string; tone: "info" | "good" | "bad" };
const Ctx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 sm:bottom-6 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          // Paper underneath, so the highlighter tint reads the same over any page (and in the dark theme).
          <div key={t.id} role={t.tone === "bad" ? "alert" : "status"} className="animate-rise pointer-events-auto max-w-md overflow-hidden rounded-pill bg-surface shadow-[0_10px_30px_-12px_rgb(0_0_0/0.5)]">
            <div className={`ui px-5 py-3 text-[0.9375rem] font-medium ${t.tone === "good" ? "bg-hl-green text-ink" : t.tone === "bad" ? "bg-hl-pink text-ink" : "bg-ink text-on-primary"}`}>{t.text}</div>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
