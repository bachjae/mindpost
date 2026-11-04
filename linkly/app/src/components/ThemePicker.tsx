"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/util";

type Theme = "light" | "dark" | "system";
const OPTIONS: { id: Theme; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "Match my device" },
];

/** Light, dark, or follow the device. Saved on this device; light is the default. */
export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the head script applied
    if (t === "dark" || t === "system") setTheme(t);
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
    <div role="radiogroup" aria-label="Appearance" className="flex flex-wrap gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={theme === o.id}
          onClick={() => pick(o.id)}
          className={cn(
            "h-10 rounded-full border-2 px-4 text-[0.9375rem] font-extrabold transition-colors",
            theme === o.id ? "border-primary bg-primary-soft text-primary-text" : "border-border bg-surface text-text-2 hover:border-border-strong",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
