// Local dev server: serves public/ and the /api/search route.
// In production on Vercel, public/ and api/ are served directly and this file is unused.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
if (existsSync(join(here, ".env"))) process.loadEnvFile(join(here, ".env"));

const { default: searchHandler } = await import("./api/search.js");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = join(here, "public");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

async function serveStatic(req, res) {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  const file = normalize(join(PUBLIC_DIR, relative));
  if (!file.startsWith(PUBLIC_DIR + sep)) {
    res.statusCode = 403;
    return res.end("Interdit");
  }
  try {
    const body = await readFile(file);
    res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end("Page introuvable");
  }
}

createServer((req, res) => {
  if (req.url.startsWith("/api/search")) return searchHandler(req, res);
  return serveStatic(req, res);
}).listen(PORT, () => {
  console.log(`Site prêt sur http://localhost:${PORT}`);
});
