"use client";
import { useEffect, useState } from "react";
import { Segmented } from "./SettingRow";

type Theme = "light" | "dark" | "system";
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
    <Segmented
      label="Appearance"
      value={theme}
      options={[
        ["light", "Light"],
        ["dark", "Dark"],
        ["system", "System"],
      ]}
      onChange={pick}
    />
  );
}
