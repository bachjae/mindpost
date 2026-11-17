// Where the server API lives. The website calls its own /api; the Android app bundles the pages
// and calls the live site (NEXT_PUBLIC_API_BASE, set by scripts/build-mobile.mjs).
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? "").replace(/\/+$/, "");

/** True in the Android app build (pages bundled in the app, not served by the website). */
export const APP_BUILD = process.env.NEXT_PUBLIC_APP_BUILD === "1";

export function apiUrl(path: string): string {
  return API_BASE + path;
}
