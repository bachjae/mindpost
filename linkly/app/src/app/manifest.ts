import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Lets students add Stickwell to their Home Screen. On iPhone that is required for reminders (Web Push).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stickwell",
    short_name: "Stickwell",
    description: "Study from your own notes.",
    start_url: "/home",
    display: "standalone",
    background_color: "#090a0f",
    theme_color: "#090a0f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
