// Interface languages. Exam questions are NEVER translated:
// - Part 107: exam is English-only (14 CFR 107.61). UI: EN/ES/DE.
// - German citizenship: exam is German-only. UI: DE/EN/UK/AR/TR/RU.
// Arabic is the only RTL interface language; German questions stay LTR
// (dir="ltr" lang="de") even in Arabic mode.

export const PART107_UI_LANGUAGES = ["en", "es", "de"] as const;
export const GERMAN_UI_LANGUAGES = ["de", "en", "uk", "ar", "tr", "ru"] as const;

export const RTL_LANGUAGES = ["ar"] as const;

export function isRtl(lang: string): boolean {
  return (RTL_LANGUAGES as readonly string[]).includes(lang);
}

/** Language priority for the German app (by demand): DE, then UK, AR, TR, RU, EN. */
export const GERMAN_LANGUAGE_PRIORITY = ["de", "uk", "ar", "tr", "ru", "en"] as const;
