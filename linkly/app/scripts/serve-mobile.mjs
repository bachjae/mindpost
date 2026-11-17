// Serve ../mobile/www the way the Android app does (MainActivity.AppPaths), for testing in a browser.
// Usage: node scripts/serve-mobile.mjs [port]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const www = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "mobile", "www");
const port = Number(process.argv[2] || 3200);
const TYPES = { ".html": "text/html", ".txt": "text/plain", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };

/** Same rules as MainActivity.AppPaths.map: every notebook id is served from the "_" page. */
export function mapPath(path) {
  const seg = path.split("/");
  const id = (i) => seg[i] && !seg[i].startsWith("__next") && !seg[i].includes(".");
  if (seg[1] === "nb" && id(2)) seg[2] = "_";
  if (seg[1] === "nb" && (seg[3] === "learn" || seg[3] === "map") && id(4)) seg[4] = "_";
  if (seg[1] === "s" && id(2)) seg[2] = "_";
  let out = seg.join("/");
  const last = seg[seg.length - 1];
  if (!last.includes(".")) out = out.replace(/\/+$/, "") + "/index.html";
  return out;
}

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const file = normalize(join(www, mapPath(decodeURIComponent(url.pathname))));
  const ok = file.startsWith(www) && existsSync(file) && statSync(file).isFile();
  const path = ok ? file : join(www, "404.html");
  res.writeHead(ok ? 200 : 404, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "credentialless" });
  res.end(readFileSync(path));
}).listen(port, () => console.log(`Android app pages on http://localhost:${port}`));
