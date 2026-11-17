import type { MetadataRoute } from "next";

export const dynamic = "force-static";

// Lets students add Linkly to their Home Screen. On iPhone that is required for reminders (Web Push).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Linkly",
    short_name: "Linkly",
    description: "Study by connecting ideas.",
    start_url: "/home",
    display: "standalone",
    background_color: "#e8e7e2",
    theme_color: "#e8e7e2",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
