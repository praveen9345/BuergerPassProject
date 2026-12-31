// Mollie website payments — worker config (BuergerPass).
// Baked-in, per-site config. No secrets, no profile/org IDs here:
// the Mollie API key comes only from env.MOLLIE_API_KEY (a Pages secret)
// and the key itself fixes the Mollie profile. Prices are baked in so a
// wrong env var can never change what a buyer is charged.
export const CONFIG = {
  product: "buergerpass",
  currency: "EUR",
  // Lifetime, launch price until LAUNCH_END (inclusive), then regular.
  priceLaunch: "4.99",
  priceRegular: "6.99",
  launchEnd: "2027-03-23",
  mollieApiBase: "https://api.mollie.com/v2",
  description: "BuergerPass Lifetime",
} as const;

// Mollie checkout locale from the browser's Accept-Language header.
// Default is de_DE (the site's primary audience).
export const LOCALE_MAP: Record<string, string> = {
  de: "de_DE",
  en: "en_US",
  uk: "uk_UA",
  ar: "ar_SA",
  tr: "tr_TR",
  ru: "ru_RU",
};

export function localeFor(acceptLanguage: string | null | undefined): string {
  if (!acceptLanguage) return "de_DE";
  const first = acceptLanguage.split(",")[0]?.trim().toLowerCase() ?? "";
  const lang = first.split("-")[0];
  return LOCALE_MAP[lang] ?? "de_DE";
}
