"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { Lin } from "./Lin";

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
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 sm:bottom-4 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-md border-[3px] bg-surface px-4 py-3 text-sm font-bold ${
              t.tone === "bad" ? "border-coral text-coral" : t.tone === "good" ? "border-line-green text-text" : "border-ink text-text"
            }`}
          >
            <Lin size={28} mood={t.tone === "bad" ? "thinking" : "happy"} />
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
