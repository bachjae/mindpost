"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/util";

type Theme = "light" | "dark" | "system";
const OPTIONS: { id: Theme; label: string; Icon: typeof Sun }[] = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

/** Light, Dark, or System polarity. Saved on this device; defaults to System. */
export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the head script applied
    if (t === "light" || t === "dark" || t === "system") setTheme(t);
  }, []);
  const pick = (t: Theme) => {
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("linkly-theme", t);
    } catch {
      /* private mode: applies for this visit only */
    }
  };
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface-2 p-1"
    >
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => pick(id)}
            className={cn(
              "ui inline-flex h-8.5 items-center gap-2 rounded-lg border px-3.5 text-[0.8125rem] font-medium transition-[background-color,border-color,color,box-shadow] duration-150",
              active
                ? "border-border-strong bg-surface text-text shadow-[inset_0_1px_0_var(--border-glow),0_1px_2px_rgba(0,0,0,0.12)]"
                : "border-transparent text-text-2 hover:text-text",
            )}
          >
            <Icon className={cn("size-3.5", active ? "text-accent" : "text-muted")} aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
