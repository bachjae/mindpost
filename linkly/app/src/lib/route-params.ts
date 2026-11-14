"use client";
import { usePathname } from "next/navigation";

/**
 * Route ids read from the URL itself. In the Android app every notebook is served from one
 * prebuilt page (/nb/_/…), so Next's useParams() would say "_"; the address is always right.
 */
export function routeParams(pathname: string): { id: string; mapId: string } {
  const seg = pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
  if (seg[0] === "nb") return { id: seg[1] ?? "", mapId: seg[2] === "learn" || seg[2] === "map" ? (seg[3] ?? "") : "" };
  if (seg[0] === "s") return { id: seg[1] ?? "", mapId: "" };
  return { id: "", mapId: "" };
}

export function useRouteParams(): { id: string; mapId: string } {
  return routeParams(usePathname() ?? "");
}
