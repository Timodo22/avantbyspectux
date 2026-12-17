// Maakt sitemap.xml uit de HTML-pagina's van deze statische site. Geen dependencies.
// Gebruik: node scripts/generate-sitemap.mjs   (vanuit de projectmap)
//
// URL's volgen de regels van Cloudflare Pages: "x.html" staat op /x, "map/index.html" op /map/.
// Pagina's met <meta name="robots" content="noindex"> en de mappen/bestanden hieronder worden overgeslagen.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SITE_URL = "https://avant-logistics.nl";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publishDir = root; // Cloudflare publiceert de hele repo
const skipDirs = new Set([".git", "node_modules", "scripts", "wp-content", "wp-includes", "wp-json", "feed", "comments"]);
const skipFiles = new Set(["404.html", "onderhoud.html"]); // onderhoud.html = placeholder "Website in onderhoud"

function* htmlFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) yield* htmlFiles(full);
    } else if (entry.name.endsWith(".html") && !skipFiles.has(entry.name)) {
      yield full;
    }
  }
}

// <meta name="robots" content="...noindex..."> in willekeurige attribuutvolgorde
const isNoindex = (html) =>
  [...html.matchAll(/<meta\b[^>]*>/gi)].some(
    ([tag]) => /\bname=["']?robots\b/i.test(tag) && /\bcontent=["'][^"']*noindex/i.test(tag),
  );
const xmlEscape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function urlPath(file) {
  const rel = path.relative(publishDir, file).split(path.sep).join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return "/" + rel.slice(0, -"index.html".length);
  return "/" + rel.slice(0, -".html".length);
}

const paths = [];
for (const file of htmlFiles(publishDir)) {
  if (isNoindex(fs.readFileSync(file, "utf8"))) continue;
  paths.push(urlPath(file));
}
paths.sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));

const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  paths.map((p) => `  <url>\n    <loc>${xmlEscape(SITE_URL + encodeURI(p))}</loc>\n  </url>\n`).join("") +
  "</urlset>\n";

fs.writeFileSync(path.join(publishDir, "sitemap.xml"), xml);
console.log(`sitemap.xml: ${paths.length} URL's\n` + paths.map((p) => "  " + p).join("\n"));
