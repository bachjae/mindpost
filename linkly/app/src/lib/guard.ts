// Scroll guard: the apps a student wants to be nudged about, and when.
// A website can't see other apps open, so the nudge comes from (a) a phone automation the
// student sets up once (iOS Shortcuts / Samsung Routines) that opens /nudge, and (b) timed pushes.

export const GUARD_APPS = [
  { id: "tiktok", name: "TikTok" },
  { id: "youtube", name: "YouTube" },
  { id: "instagram", name: "Instagram" },
  { id: "snapchat", name: "Snapchat" },
  { id: "x", name: "X" },
  { id: "reddit", name: "Reddit" },
  { id: "netflix", name: "Netflix" },
  { id: "discord", name: "Discord" },
  { id: "twitch", name: "Twitch" },
] as const;

export const MAX_CUSTOM_APP = 30;
export const MAX_SCROLL_TIMES = 4;
export const DEFAULT_SCROLL_TIMES = ["16:00", "21:00"];

/** Display name for an app id (custom apps are stored as their name). */
export function appName(id: string): string {
  return GUARD_APPS.find((a) => a.id === id)?.name ?? id;
}

/** "TikTok", "TikTok or YouTube", "TikTok, YouTube or Instagram". */
export function appList(ids: string[], max = 3): string {
  const names = ids.map(appName).slice(0, max);
  if (ids.length > max) names.push("the rest");
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

export function isTime(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** Path the phone automation opens. The app name is shown on the page. */
export function nudgePath(app?: string): string {
  return app ? `/nudge?app=${encodeURIComponent(app)}` : "/nudge";
}
