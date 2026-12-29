// Size budget gate (AGENTS.md "Size optimization", 29 Dec 2026).
// Run after `npm --prefix website run build`:  npm run check:size
// Hard gates fail (exit 1); targets only warn. Never weaken a gate here
// to make a breach pass — fix the source or report the breach.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const KB = 1000, MB = 1000 * KB;
const BUDGETS = {
  initialJsGzip: { target: 170 * KB, hard: 200 * KB, label: "Web initial JS (gzip)" },
  distTotal: { target: 5 * MB, hard: 8 * MB, label: "Web dist total" },
  langChunkGzip: { target: 250 * KB, hard: 350 * KB, label: "Web per-language chunk (gzip)" },
  singleImage: { target: 120 * KB, hard: 250 * KB, label: "Single shipped image" },
};
const gzip = (buf) => zlib.gzipSync(buf, { level: 9 }).length;
const brotli = (buf) =>
  zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
const fmt = (n) => (n >= MB ? `${(n / MB).toFixed(2)} MB` : `${(n / KB).toFixed(1)} kB`);

let failures = 0;
function check(key, value, detail = "") {
  const b = BUDGETS[key];
  const status = value > b.hard ? "FAIL" : value > b.target ? "warn" : "ok";
  if (status === "FAIL") failures++;
  console.log(
    `${status.padEnd(4)} ${b.label.padEnd(36)} ${fmt(value).padStart(9)}  target ${fmt(b.target)}  hard ${fmt(b.hard)}${detail ? "  " + detail : ""}`,
  );
}

const dist = path.join(root, "website/dist");
if (!fs.existsSync(dist)) {
  console.error("website/dist missing — build the website first (npm --prefix website run build).");
  process.exit(2);
}
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
const distFiles = walk(dist);
check("distTotal", distFiles.reduce((a, f) => a + fs.statSync(f).size, 0), `(${distFiles.length} files)`);

// Initial JS = the entry chunk referenced by dist/index.html.
const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const entry = html.match(/src="\/assets\/(index-[^"]+\.js)"/)?.[1];
if (!entry) { console.error("No entry JS found in dist/index.html"); process.exit(2); }
const entryBuf = fs.readFileSync(path.join(dist, "assets", entry));
check("initialJsGzip", gzip(entryBuf), `(${entry}: raw ${fmt(entryBuf.length)}, brotli ${fmt(brotli(entryBuf))})`);

// Per-language explanation chunks.
for (const lang of ["de", "en", "uk", "ar", "tr", "ru"]) {
  const f = fs.readdirSync(path.join(dist, "assets")).find((n) => n.startsWith(`${lang}-`) && n.endsWith(".js"));
  if (!f) { console.error(`Missing ${lang} chunk in dist/assets`); failures++; continue; }
  check("langChunkGzip", gzip(fs.readFileSync(path.join(dist, "assets", f))), `(${f})`);
}

// Largest shipped image (web dist + native app assets; store screenshots excluded).
const imgExt = /\.(png|jpe?g|webp|gif|avif)$/i;
const images = [...distFiles, ...walk(path.join(root, "app/assets"))].filter((f) => imgExt.test(f));
const largest = images.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
check("singleImage", fs.statSync(largest).size, `(${path.relative(root, largest)}, ${images.length} images)`);

if (failures) { console.error(`\n${failures} hard size budget(s) breached.`); process.exit(1); }
console.log("\nAll hard size budgets pass.");
