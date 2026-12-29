// Per-language explanations, loaded lazily (size/memory audit 29 Dec 2026).
// Only the chosen language's JSON module is evaluated/parsed; the other five
// stay unevaluated in the bundle. All six files ship in the app, so this is
// fully offline — no download, no network. Static require() per language so
// Metro can resolve every file at build time.
type ExplMap = Record<string, string>;

let cachedLang = "";
let cachedMap: ExplMap | null = null;

function load(lang: string): ExplMap {
  if (cachedMap && cachedLang === lang) return cachedMap;
  let map: ExplMap;
  switch (lang) {
    case "en": map = require("../assets/expl/en.json"); break;
    case "uk": map = require("../assets/expl/uk.json"); break;
    case "ar": map = require("../assets/expl/ar.json"); break;
    case "tr": map = require("../assets/expl/tr.json"); break;
    case "ru": map = require("../assets/expl/ru.json"); break;
    case "de":
    default: map = require("../assets/expl/de.json"); break;
  }
  cachedLang = lang;
  cachedMap = map;
  return map;
}

/** Real explanation for a question in the chosen help language. */
export function explanationFor(id: string, lang: string): string | undefined {
  return load(lang)[id] ?? (lang !== "de" ? load("de")[id] : undefined);
}
