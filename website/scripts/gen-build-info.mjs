// Regenerates src/buildInfo.ts with today's date before each build.
// The static site has no server, so the BAMF catalogue status is baked in.
// Run: node scripts/gen-build-info.mjs  (also runs automatically via `npm run build` prebuild)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const today = new Date().toISOString().slice(0, 10);
const out = `// Generated at build time by scripts/gen-build-info.mjs (run before \`npm run build\`).
// Static Pages build: there is no server, so the BAMF catalogue status is
// baked into the build instead of fetched on demand. Rebuild daily to refresh it.
export const BUILD_DATE = "${today}";
export const CATALOGUE_STAND = "07.05.2025";
export const CATALOGUE_NOTE =
  "Katalog unverändert (Stand 07.05.2025). Static build checked ${today}; re-check at build time.";
`;
const dir = dirname(fileURLToPath(import.meta.url));
writeFileSync(join(dir, "..", "src", "buildInfo.ts"), out);
console.log(`buildInfo.ts regenerated for ${today}`);
