import type { NextConfig } from "next";

// LINKLY_EXPORT=1 (scripts/build-mobile.mjs): static pages bundled into the Android app.
const appExport = process.env.LINKLY_EXPORT === "1";

// The Android app's pages run on https://localhost and call this site's API.
const APP_ORIGIN = "https://localhost";

const nextConfig: NextConfig = {
  ...(appExport ? { output: "export" as const, trailingSlash: true, images: { unoptimized: true } } : {}),
  // Lets a second build (e.g. against a local database) live beside the main one.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Server-only parsers stay as normal node modules (not bundled).
  serverExternalPackages: ["unpdf"],
  async headers() {
    if (appExport) return []; // static files: the app sets its own headers
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: APP_ORIGIN },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "content-type" },
          { key: "Access-Control-Max-Age", value: "86400" },
          { key: "Vary", value: "Origin" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          // Cross-origin isolation lets on-device speech models use several CPU threads (several times faster).
          // "credentialless" still loads public files (models, fonts) from other sites without extra headers.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
        ],
      },
    ];
  },
};

export default nextConfig;
