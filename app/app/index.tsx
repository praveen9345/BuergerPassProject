// BuergerPass — German Citizenship Test Trainer (Einbürgerungstest), Expo entry.
// Bank + UI strings are generated at build time from the canonical Space
// files (scripts/export-banks.mjs). Never hand-edit the JSON in assets/.
// Brand: BuergerPass (short brand, audit 2026-12-21). Original book/roof+sun logo.
// Pricing (audit): €4.99 launch · €6.99 one-time. Free: all questions + 1 mock/day.
// Explanations: REAL explanations for ALL 460 questions in 6 languages
// (100 most-missed Dec 2026 + remaining 360 completed 29 Dec 2026,
// assets/expl/<lang>.json, loaded lazily per language). Exam questions
// stay German-only.
// Pictures: 43 original redrawn images (apps/german/app/pictures.ts) — the
// 13 picture questions per learner now show real in-app images, not a PDF link.
// Exam questions stay German-only; UI is DE/EN/UK/AR/TR/RU (Arabic RTL).
import { useEffect } from "react";
import { Trainer, type TrainerConfig } from "@app-desk/shared/src/native/Trainer";
import { ErrorBoundary } from "@app-desk/shared/src/native/ErrorBoundary";
// v1.1 payment (free download + lifetime IAP, iOS + Android): configure
// RevenueCat on start. No-op when no API key is set (see lib/purchases).
// v1.0 stays a paid download and is NOT touched by this.
import { initPurchases } from "../lib/purchases";
import bankData from "../assets/bank.json";
import contentData from "../assets/content.json";
import { explanationFor } from "../lib/explanations";
import { PICTURES } from "./pictures";

const TOPIC_LABELS: Record<string, string> = {
  demokratie: "Demokratie",
  geschichte: "Geschichte",
  gesellschaft: "Gesellschaft",
  bundesland: "Bundesland",
};
const TOPIC_WEIGHTS: Record<string, number> = { Demokratie: 15, Geschichte: 9, Gesellschaft: 6, Bundesland: 3 };

const rawBank = (bankData as any).questions;
const bank = rawBank.map((q: any) => ({
  id: q.id,
  topic: TOPIC_LABELS[q.topic] ?? q.topic,
  text: q.text,
  choices: q.choices,
  correct: q.correct,
  chart: q.picture,
  picture: q.picture,
  state: q.state,
  // Real explanation is resolved lazily per help language via
  // config.explanationFor (only that language is parsed; offline).
  explanation: "",
  citation: "BAMF-Fragenkatalog, Stand 07.05.2025",
  stemImage: PICTURES[q.id]?.stem,
  optionImages: PICTURES[q.id]?.options,
}));
const content: any = contentData;

// Template explanation — fallback ONLY if a real explanation is missing.
// The real explanations above are the product; this must never be the norm.
const EXPLAIN_TEMPLATES: Record<string, (correct: string) => string> = {
  de: (c) => `Richtig ist: „${c}". Merke dir diese Antwort für die Prüfung.`,
  en: (c) => `The correct answer is: "${c}". Remember this for the exam.`,
  uk: (c) => `Правильна відповідь: «${c}». Запам'ятайте це для іспиту.`,
  ar: (c) => `الإجابة الصحيحة هي: «${c}». تذكّر هذا للاختبار.`,
  tr: (c) => `Doğru cevap: „${c}". Bunu sınav için aklınızda tutun.`,
  ru: (c) => `Правильный ответ: «${c}». Запомните это для экзамена.`,
};

// Wording overrides: since 29 Dec 2026 explanations really are in
// 6 languages for all 460 questions, so the claim is now true.
const HONEST: Record<string, Record<string, string | string[]>> = {
  de: {
    subtitle: "310 Fragen · 33 · 60 Min · ab 17 bestanden",
    killerSub: "Kann ich jetzt den Antrag stellen — und was fehlt mir noch? Kostenlos.",
    onboardSub: "Wähle dein Bundesland – daraus kommen 3 deiner 33 Prüfungsfragen. Die Prüfung ist auf Deutsch; Erklärungen gibt es in 6 Sprachen.",
    chooseLang: "Hilfe-Sprache (Oberfläche)",
    proFeatures: ["Alle 310 Fragen + Bildfragen", "Erklärungen für alle 460 Fragen in 6 Sprachen", "Unbegrenzte Simulationen & Fehlertraining", "Offline, keine Werbung, kein Abo"],
  },
  en: {
    subtitle: "310 questions · 33 · 60 min · pass at 17",
    killerSub: "Can I apply now — and what am I still missing? Free.",
    onboardSub: "Pick your Bundesland – 3 of your 33 exam questions come from it. The exam is in German; explanations are in 6 languages.",
    chooseLang: "Help language (interface)",
    proFeatures: ["All 310 questions + picture questions", "Explanations for all 460 questions in 6 languages", "Unlimited mocks & mistake drill", "Offline, no ads, no subscription"],
  },
  uk: {
    subtitle: "310 питань · 33 · 60 хв · складено від 17",
    killerSub: "Чи можу я подавати зараз — і чого ще бракує? Безкоштовно.",
    onboardSub: "Оберіть свою землю – 3 з 33 питань іспиту саме про неї. Іспит німецькою; пояснення – 6 мовами.",
    chooseLang: "Мова допомоги (інтерфейс)",
    proFeatures: ["Усі 310 питань + питання з картинками", "Пояснення до всіх 460 питань 6 мовами", "Безлімітні пробні іспити та робота над помилками", "Офлайн, без реклами, без підписки"],
  },
  ar: {
    subtitle: "310 سؤالاً · 33 · 60 دقيقة · النجاح من 17",
    killerSub: "هل يمكنني التقديم الآن — وما الذي ينقصني؟ مجاناً.",
    onboardSub: "اختر ولايتك – 3 من أسئلة الامتحان الـ33 منها. الامتحان بالألمانية؛ الشرح بـ6 لغات.",
    chooseLang: "لغة المساعدة (الواجهة)",
    proFeatures: ["كل الأسئلة الـ310 + أسئلة الصور", "شرح لكل الأسئلة الـ460 بـ6 لغات", "امتحانات تجريبية وتدرّب على الأخطاء بلا حدود", "دون اتصال، بدون إعلانات، بدون اشتراك"],
  },
  tr: {
    subtitle: "310 soru · 33 · 60 dk · 17'den itibaren başarılı",
    killerSub: "Şimdi başvurabilir miyim — neyim eksik? Ücretsiz.",
    onboardSub: "Eyaletini seç – 33 sınav sorusunun 3'ü oradan gelir. Sınav Almanca; açıklamalar 6 dilde.",
    chooseLang: "Yardım dili (arayüz)",
    proFeatures: ["310 sorunun tamamı + resimli sorular", "460 sorunun tamamına 6 dilde açıklama", "Sınırsız deneme ve hata çalışması", "Çevrimdışı, reklamsız, aboneliksiz"],
  },
  ru: {
    subtitle: "310 вопросов · 33 · 60 мин · сдано от 17",
    killerSub: "Могу ли я подавать сейчас — и чего не хватает? Бесплатно.",
    onboardSub: "Выберите свою землю – 3 из 33 вопросов экзамена именно о ней. Экзамен на немецком; объяснения – на 6 языках.",
    chooseLang: "Язык помощи (интерфейс)",
    proFeatures: ["Все 310 вопросов + вопросы с картинками", "Объяснения ко всем 460 вопросам на 6 языках", "Безлимитные пробные экзамены и работа над ошибками", "Офлайн, без рекламы, без подписки"],
  },
};

const config: TrainerConfig = {
  appId: "german",
  storageKey: "german-native-v1",
  title: "BuergerPass",
  subtitle: "310 Fragen · 33 · 60 Min · ab 17 bestanden",
  accent: "#c8102e",
  bg: "#ffffff",
  surface: "#ffffff",
  surface2: "#f8f3e8",
  text: "#141310",
  dim: "#6f6a5e",
  border: "#e8e0cc",
  bank,
  examCount: 33,
  examMinutes: 60,
  passMark: 17,
  topicWeights: TOPIC_WEIGHTS,
  freeQuestions: 460,
  freeMocks: 1,
  freeMockPerDay: true,
  priceLabel: "€4.99 launch · €6.99 one-time",
  launchPriceLabel: "€4.99 launch · until 23 Mar 2027",
  entitlementId: "lifetime",
  languages: content.langs,
  defaultLang: "de",
  labelsFor: (lang: string) => ({ ...(content.str[lang] ?? content.str.de), ...(HONEST[lang] ?? HONEST.de) }),
  topics: ["Demokratie", "Geschichte", "Gesellschaft", "Bundesland"],
  states: content.states,
  disclaimer: "Nicht mit dem BAMF verbunden. Kein offizielles Angebot. Fragenkatalog Stand 07.05.2025. Erklärungen in 6 Sprachen.",
  killer: { label: "Einbürgerungs-Check", icon: "✓", kind: "check", sub: "Kann ich jetzt den Antrag stellen — und was fehlt mir noch? Kostenlos." },
  killerShort: "Check",
  logoImage: require("../assets/logo.webp"),
  stateTopic: "Bundesland",
  explanationFor,
  explainTemplate: (q, lang) => {
    // Real explanation exists for every question/language — the Trainer
    // shows it via config.explanationFor. Template only if truly missing.
    if (explanationFor(q.id, lang)) return null;
    const correct = q.choices[q.correct];
    const tpl = EXPLAIN_TEMPLATES[lang] ?? EXPLAIN_TEMPLATES.en;
    const keyword = correct.replace(/[.,;:!?()"]/g, "").split(/\s+/).slice(0, 3).join(" ");
    return {
      explanation: tpl(correct),
      translation: lang === "de" ? q.text : `${q.text} — ${tpl(correct)}`,
      keyword,
    };
  },
};

export default function GermanApp() {
  // v1.1 payment: configure RevenueCat once on start (iOS + Android).
  // Safe when unconfigured — Trainer falls back to the preview unlock.
  useEffect(() => {
    initPurchases().catch(() => undefined);
  }, []);

  return (
    <ErrorBoundary accent="#c8102e">
      <Trainer config={config} />
    </ErrorBoundary>
  );
}
