# BuergerPassProject

BuergerPass — German citizenship test trainer (Einbürgerungstest / Leben in Deutschland).
Live website: https://buergerpass.pages.dev/

Private repository. Payment is **not wired yet** — the Pro/lifetime unlock in the
app and website is an honestly-labelled preview only. Do not launch a store
listing as if payment works.

## Layout

- `website/` — the public website / web trainer. Static Vite + React app, the
  same trainer that is live at https://buergerpass.pages.dev/ (Cloudflare Pages).
  Run: `cd website && npm install && npm run build` (see `website/README.md`).
- `app/` — the native Expo / React Native app for Android and iOS
  (`com.appdesk.einbuergerungstest`, BuergerPass v1.0.1).
  Run: `cd app && npm install && npx expo start`, then `npm run android` /
  `npm run ios`. iOS is generated on demand with `expo prebuild` / EAS —
  there is no checked-in `ios/` folder. Android native project is in
  `app/android/` (prebuilt by Expo). See `app/eas.json` for EAS profiles.
- `shared/` — `@app-desk/shared`, the shared TypeScript package the native
  app imports (`Trainer`, `Quiz`, `CitizenshipCheck`, `ErrorBoundary`,
  exam/paywall/SRS logic). In this repo it lives at `shared/` and the app
  references it as `file:../shared` (in `app/package.json`,
  `app/tsconfig.json` and `app/metro.config.js` — adjusted from the original
  monorepo layout `../../packages/shared`).

## Binary assets NOT in this push

`push_files` can only push UTF-8 text, so binary assets are intentionally
omitted and must be added separately (e.g. with a local `git push`, or
GitHub web upload) before the app/website will build and run fully:

- `website/public/logo.webp`, `website/src/assets/logo.webp`,
  `website/src/assets/app-icon.webp`
- `app/assets/icon.png`, `app/assets/adaptive-icon.png`,
  `app/assets/splash.png`
- `app/assets/pictures/*.webp (768px, size audit 29 Dec 2026)` — 49 original picture images required by
  `app/app/pictures.ts` (flags, coats of arms, maps, ballot papers)
- Android launcher/splash images under
  `app/android/app/src/main/res/mipmap-*/` (`*.webp`) and
  `app/android/app/src/main/res/drawable-*/splashscreen_logo.png`
- Also omitted: `android/gradle/wrapper/gradle-wrapper.jar` (regenerate with
  `gradle wrapper`), `android/app/debug.keystore` (debug keystore — never
  commit a keystore), `android/local.properties` (local SDK path),
  `node_modules/`, `dist/`, build outputs, `.apk` files, `.env` / secrets.

## Data

- Website question bank: `website/src/data/questions.json` (460 BAMF
  catalogue questions, Stand 07.05.2025; 310 per learner) with real
  explanations for the 100 most-missed questions in
  `website/src/data/explanations.ts`.
- Native bank: `app/assets/bank.json` (460 questions) and
  `app/assets/expl/<lang>.json` (per language, lazy-loaded).
