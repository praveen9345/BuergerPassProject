# Tests — German Citizenship Test Trainer (static build)

Run on **2026-12-21** in `~/workspace/cloudflare-deploy/german/`.
Node v24.22.1, npm (85 packages installed).

## 1. Install

```sh
npm install --no-audit --no-fund
```

Result: `added 85 packages`, exit 0.

## 2. Typecheck + build

```sh
npm run build
# prebuild: node scripts/gen-build-info.mjs  -> "buildInfo.ts regenerated for 2026-12-21"
# build:    tsc -b && vite build
```

Result: exit 0. `tsc -b` passed (no type errors). Vite built 79 modules
(final rebuild after the last source check, 12:11 CET):

- `dist/index.html` — 0.78 kB
- `dist/assets/index-BsiN-4X5.css` — 17.82 kB (Tailwind v4)
- `dist/assets/index-Ba1-ALb0.js` — 516.25 kB (gzip 148.01 kB)

One warning only: chunk > 500 kB after minification (single bundle holds
React + the 460-question bank + 6-language strings). Cosmetic; no action
taken — the app is a single-page trainer, not a multi-route site.

## 3. Serve dist/ locally and curl

```sh
python3 -m http.server 4174 -d dist
curl -o /dev/null -w "%{http_code}" http://127.0.0.1:4174/                              # 200, 777 B
curl -o /dev/null -w "%{http_code}" http://127.0.0.1:4174/assets/index-*.js              # 200, 516247 B (final build: index-Ba1-ALb0.js)
curl -o /dev/null -w "%{http_code}" http://127.0.0.1:4174/assets/index-*.css             # 200, 17818 B (final build: index-BsiN-4X5.css)
```

Result: all three return **200**. (A first attempt that omitted the
`assets/` prefix returned 404 for the asset URLs — test-command error, not
a site error; re-run with the correct path returned 200.)

## 4. Bundle contents (Python check against `src/data/questions.json`)

- Source bank: **460 questions**; every one of the 460 question ids is
  present in the built JS — **0 missing**.
- No `./actions` fetch in the built JS; no `space-sdk` string in the built JS.
- `german-static-v1` localStorage key present in the bundle.
- Lifetime price `9,99` present; Arabic label `العربية` present; RTL logic present.

## 5. API smoke test (Node, localStorage shim, esbuild bundle of `src/api.ts`)

`esbuild /tmp/api-smoke.mjs --bundle --platform=node` then `node` it.
All assertions passed:

- `getState` defaults: Berlin / de / onboarded false / unlocked false,
  0 attempts, catalogue `{stand: "07.05.2025", checkedAt: "2026-12-21T12:00:00.000Z",
  note: "Katalog unverändert (Stand 07.05.2025). Static build checked 2026-12-21; re-check at build time."}`
- After `saveSettings` (Bayern, en, exam 2027-03-01, onboarded) +
  2× correct on g1, 1× wrong on g2: g1 summary
  `{correct: 2, wrong: 0, lastCorrect: true, streak: 2}` (same streak rule
  as the server), g2 `{correct: 0, wrong: 1, lastCorrect: false, streak: 0}`;
  totalAttempts 3; bookmark g1 persisted; mock (20/33) persisted;
  checklist item persisted.
- `explain` (en, g1): template explanation stating the correct answer
  `"hier Meinungsfreiheit gilt."`, keyword `Regierung, Meinungsfreiheit`
  (heuristic extraction), translation = German question + note that the
  full translated explanation is in the native app; first call
  `cached: false`, second call `cached: true`. German call returns the
  question restated simply (`Einfach gesagt: …`).
- `setUnlocked({unlocked: true})` persisted; `refreshCatalogue()` returned
  `{stand: "07.05.2025", changed: false, note: "Katalog unverändert (Stand 07.05.2025)"}`.
- `resetProgress()` cleared attempts/bookmarks/mocks (0/0/0) and kept
  settings (Bundesland still Bayern).

## Not tested here

- No browser run: rendering, taps, mock timer and RTL layout were verified
  only by code inspection and bundle checks (no live-browser tool in this
  subagent). Recommend a quick click-through after the Pages deploy.
- No deploy: no Cloudflare token/account on this VM (see README.md).
