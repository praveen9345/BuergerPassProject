// Bundles worker/_worker.ts -> dist/_worker.js (Cloudflare Pages
// Advanced Mode worker) with esbuild. Runs as `postbuild` — AFTER
// `vite build`, because vite empties dist/ first.
// Run: node scripts/build-worker.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(dir, "..");
const esbuild = path.join(web, "node_modules/.bin/esbuild");
execFileSync(
  esbuild,
  [
    path.join(web, "worker/_worker.ts"),
    "--bundle",
    "--format=esm",
    "--platform=browser",
    `--outfile=${path.join(web, "dist/_worker.js")}`,
  ],
  { stdio: "inherit" },
);
const out = path.join(web, "dist/_worker.js");
console.log(`worker bundled: dist/_worker.js (${fs.statSync(out).size} bytes)`);
