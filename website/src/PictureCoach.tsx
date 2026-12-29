// Picture Coach (Bilder-Trainer) — BuergerPass.
// In-app picture practice with ORIGINAL simplified drawings (no BAMF press
// photos copied): flags, coats of arms, ballot papers, and a tap-the-state
// map. The drawings live in ./pictures.tsx and are shared with the real
// questions in App.tsx — the same images learners see in the test.
// Free, no account, works offline, best score saved locally.
import { useEffect, useState } from "react";
import type { Lang } from "./api";

type L6 = Record<Lang, string>;
const S = (m: L6, lang: Lang) => m[lang];
const KEY = "buergerpass-picturecoach-v1";

// ---------- original drawings (SVG, no copied images) ----------
function FlagEU() {
  return (
    <svg viewBox="0 0 120 80" className="h-28 w-auto rounded-lg shadow" role="img" aria-label="EU flag">
      <rect width="120" height="80" fill="#003399" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        return <circle key={i} cx={60 + 24 * Math.cos(a)} cy={40 + 24 * Math.sin(a)} r="3.2" fill="#ffcc00" />;
      })}
    </svg>
  );
}
function FlagDDR() {
  return (
    <svg viewBox="0 0 120 80" className="h-28 w-auto rounded-lg shadow" role="img" aria-label="DDR flag">
      <rect width="120" height="80" fill="#000" /><rect y="26.7" width="120" height="26.6" fill="#dd0000" /><rect y="53.3" width="120" height="26.7" fill="#ffce00" />
      <circle cx="60" cy="40" r="11" fill="none" stroke="#ffce00" strokeWidth="2" />
      <text x="60" y="44" textAnchor="middle" fontSize="11" fill="#ffce00">⚒</text>
    </svg>
  );
}
function FlagBRD() {
  return (
    <svg viewBox="0 0 120 80" className="h-28 w-auto rounded-lg shadow" role="img" aria-label="German flag">
      <rect width="120" height="80" fill="#000" /><rect y="26.7" width="120" height="26.6" fill="#dd0000" /><rect y="53.3" width="120" height="26.7" fill="#ffce00" />
    </svg>
  );
}
function CoatEagle() {
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-auto" role="img" aria-label="Federal eagle">
      <rect width="100" height="100" rx="10" fill="#ffce00" />
      <path d="M50 18 L62 34 L58 52 L66 44 L60 62 L54 56 L50 74 L46 56 L40 62 L34 44 L42 52 L38 34 Z" fill="#000" />
      <circle cx="50" cy="30" r="5" fill="#000" />
    </svg>
  );
}
function CoatDDR() {
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-auto" role="img" aria-label="DDR coat of arms">
      <rect width="100" height="100" rx="10" fill="#dd0000" />
      <circle cx="50" cy="50" r="26" fill="none" stroke="#ffce00" strokeWidth="3" />
      <text x="50" y="60" textAnchor="middle" fontSize="26" fill="#ffce00">⚒</text>
    </svg>
  );
}
function CoatBavaria() {
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-auto" role="img" aria-label="Bavarian diamonds">
      <rect width="100" height="100" rx="10" fill="#fff" stroke="#999" />
      {Array.from({ length: 25 }).map((_, i) => {
        const x = (i % 5) * 20; const y = Math.floor(i / 5) * 20;
        return <rect key={i} x={x} y={y} width="20" height="20" fill={(Math.floor(i / 5) + (i % 5)) % 2 === 0 ? "#0098db" : "#fff"} />;
      })}
    </svg>
  );
}
function Ballot({ crosses, label }: { crosses: number[]; label: string }) {
  return (
    <div className="w-24 rounded-lg border border-[var(--border)] bg-white p-2 text-center text-black">
      <p className="text-[10px] font-bold">{label}</p>
      {[0, 1].map((box) => (
        <div key={box} className="mx-auto mt-1 flex h-7 w-7 items-center justify-center border-2 border-black text-lg font-bold">
          {crosses.includes(box) ? "✕" : ""}
        </div>
      ))}
      <p className="mt-1 text-[9px] text-gray-500">2 Kandidaten</p>
    </div>
  );
}
// Tile map of Germany (schematic, original). Codes: SH MV HH HB NI BB BE NW ST HE TH SN RP BW BY SL.
const TILES: { code: string; name: string; x: number; y: number }[] = [
  { code: "SH", name: "Schleswig-Holstein", x: 5, y: 0 },
  { code: "MV", name: "Mecklenburg-Vorpommern", x: 7, y: 0 },
  { code: "HH", name: "Hamburg", x: 5, y: 1 },
  { code: "HB", name: "Bremen", x: 4, y: 1 },
  { code: "NI", name: "Niedersachsen", x: 3, y: 1 },
  { code: "BB", name: "Brandenburg", x: 7, y: 1 },
  { code: "BE", name: "Berlin", x: 7, y: 2 },
  { code: "NW", name: "Nordrhein-Westfalen", x: 2, y: 2 },
  { code: "ST", name: "Sachsen-Anhalt", x: 6, y: 2 },
  { code: "HE", name: "Hessen", x: 3, y: 3 },
  { code: "TH", name: "Thüringen", x: 5, y: 3 },
  { code: "SN", name: "Sachsen", x: 7, y: 3 },
  { code: "RP", name: "Rheinland-Pfalz", x: 2, y: 4 },
  { code: "BW", name: "Baden-Württemberg", x: 4, y: 4 },
  { code: "BY", name: "Bayern", x: 6, y: 4 },
  { code: "SL", name: "Saarland", x: 2, y: 5 },
];
function TileMap({ target, picked, onPick, reveal }: {
  target: string; picked: string | null; onPick: (code: string) => void; reveal: boolean;
}) {
  return (
    <div className="relative mx-auto h-64 w-72" role="group" aria-label="Map of Germany">
      {TILES.map((t) => {
        const isTarget = t.code === target;
        const isPicked = picked === t.code;
        const cls = reveal && isTarget ? "bg-[var(--green-bg)] text-[var(--text)] border-[var(--green)]"
          : reveal && isPicked ? "bg-[var(--red-bg)] text-[var(--text)] border-[var(--accent)]"
          : isPicked ? "bg-[var(--text)] text-[var(--bg)] border-[var(--text)]"
          : "bg-[var(--surface)] border-[var(--border)]";
        return (
          <button key={t.code} type="button" onClick={() => onPick(t.code)} disabled={reveal}
            aria-label={t.name}
            className={`absolute flex h-10 w-10 items-center justify-center rounded-lg border-2 text-xs font-bold ${cls}`}
            style={{ left: `${t.x * 40}px`, top: `${t.y * 42}px` }}>
            {t.code}
          </button>
        );
      })}
    </div>
  );
}

// ---------- questions ----------
interface PCQ {
  id: string; drill: L6; prompt: L6; art: "eu" | "ddr" | "brd" | "eagle" | "ddrcoat" | "bavaria" | "ballot" | "map";
  target?: string; options: L6[]; correct: number; why: L6;
}
const QUESTIONS: PCQ[] = [
  {
    id: "flag-eu", drill: { de: "Flaggen", en: "Flags", uk: "Прапори", ar: "الأعلام", tr: "Bayraklar", ru: "Флаги" },
    prompt: { de: "Welche ist die Flagge der Europäischen Union?", en: "Which is the flag of the European Union?", uk: "Який прапор Європейського Союзу?", ar: "أي علم هو علم الاتحاد الأوروبي؟", tr: "Avrupa Birliği bayrağı hangisi?", ru: "Какой флаг Европейского союза?" },
    art: "eu", options: [
      { de: "Blau mit 12 goldenen Sternen im Kreis", en: "Blue with 12 gold stars in a circle", uk: "Синій з 12 золотими зірками по колу", ar: "أزرق مع 12 نجمة ذهبية في دائرة", tr: "Daire içinde 12 altın yıldızlı mavi", ru: "Синий с 12 золотыми звёздами по кругу" },
      { de: "Schwarz-Rot-Gold mit Hammer und Zirkel", en: "Black-red-gold with hammer and compass", uk: "Чорно-червоно-золотий з молотом і циркулем", ar: "أسود-أحمر-ذهبي مع مطرقة وفرجار", tr: "Çekiç ve pergelli siyah-kırmızı-altın", ru: "Чёрно-красно-золотой с молотом и циркулем" },
      { de: "Schwarz-Rot-Gold ohne Wappen", en: "Black-red-gold without a coat of arms", uk: "Чорно-червоно-золотий без герба", ar: "أسود-أحمر-ذهبي بدون شعار", tr: "Armasız siyah-kırmızı-altın", ru: "Чёрно-красно-золотой без герба" },
    ],
    correct: 0,
    why: { de: "Die EU-Flagge: blauer Grund, 12 goldene Sterne im Kreis. Merke: 12 Sterne = EU.", en: "The EU flag: blue background, 12 gold stars in a circle. Remember: 12 stars = EU.", uk: "Прапор ЄС: синє тло, 12 золотих зірок по колу. Запам'ятайте: 12 зірок = ЄС.", ar: "علم الاتحاد الأوروبي: خلفية زرقاء، 12 نجمة ذهبية في دائرة. تذكّر: 12 نجمة = الاتحاد الأوروبي.", tr: "AB bayrağı: Mavi zemin, daire içinde 12 altın yıldız. Unutma: 12 yıldız = AB.", ru: "Флаг ЕС: синий фон, 12 золотых звёзд по кругу. Запомните: 12 звёзд = ЕС." },
  },
  {
    id: "flag-ddr", drill: { de: "Flaggen", en: "Flags", uk: "Прапори", ar: "الأعلام", tr: "Bayraklar", ru: "Флаги" },
    prompt: { de: "Welche war die Flagge der DDR?", en: "Which was the flag of the GDR (East Germany)?", uk: "Який був прапор НДР?", ar: "أي علم كان علم ألمانيا الشرقية؟", tr: "DDR bayrağı hangisiydi?", ru: "Какой был флаг ГДР?" },
    art: "ddr", options: [
      { de: "Blau mit 12 goldenen Sternen", en: "Blue with 12 gold stars", uk: "Синій з 12 золотими зірками", ar: "أزرق مع 12 نجمة ذهبية", tr: "12 altın yıldızlı mavi", ru: "Синий с 12 золотыми звёздами" },
      { de: "Schwarz-Rot-Gold ohne Wappen", en: "Black-red-gold without a coat of arms", uk: "Чорно-червоно-золотий без герба", ar: "أسود-أحمر-ذهبي بدون شعار", tr: "Armasız siyah-kırmızı-altın", ru: "Чёрно-красно-золотой без герба" },
      { de: "Schwarz-Rot-Gold mit Hammer, Zirkel und Ährenkranz", en: "Black-red-gold with hammer, compass and ears of corn", uk: "Чорно-червоно-золотий з молотом, циркулем і колоссям", ar: "أسود-أحمر-ذهبي مع مطرقة وفرجار وسنابل", tr: "Çekiç, pergel ve başak çelenkli siyah-kırmızı-altın", ru: "Чёрно-красно-золотой с молотом, циркулем и колосьями" },
    ],
    correct: 2,
    why: { de: "Die DDR-Flagge war Schwarz-Rot-Gold mit dem DDR-Wappen in der Mitte (Hammer, Zirkel, Ährenkranz).", en: "The GDR flag was black-red-gold with the GDR coat of arms in the middle (hammer, compass, ears of corn).", uk: "Прапор НДР був чорно-червоно-золотим із гербом НДР посередині (молот, циркуль, колосся).", ar: "كان علم ألمانيا الشرقية أسود-أحمر-ذهبي مع شعار ألمانيا الشرقية في المنتصف (مطرقة وفرجار وسنابل).", tr: "DDR bayrağı, ortasında DDR arması (çekiç, pergel, başak çelengi) olan siyah-kırmızı-altındı.", ru: "Флаг ГДР был чёрно-красно-золотым с гербом ГДР в центре (молот, циркуль, колосья)." },
  },
  {
    id: "flag-brd", drill: { de: "Flaggen", en: "Flags", uk: "Прапори", ar: "الأعلام", tr: "Bayraklar", ru: "Флаги" },
    prompt: { de: "Welche ist die Flagge der Bundesrepublik Deutschland?", en: "Which is the flag of the Federal Republic of Germany?", uk: "Який прапор Федеративної Республіки Німеччина?", ar: "أي علم هو علم جمهورية ألمانيا الاتحادية؟", tr: "Almanya Federal Cumhuriyeti bayrağı hangisi?", ru: "Какой флаг Федеративной Республики Германия?" },
    art: "brd", options: [
      { de: "Blau mit 12 goldenen Sternen", en: "Blue with 12 gold stars", uk: "Синій з 12 золотими зірками", ar: "أزرق مع 12 نجمة ذهبية", tr: "12 altın yıldızlı mavi", ru: "Синий с 12 золотыми звёздами" },
      { de: "Schwarz-Rot-Gold mit Wappen", en: "Black-red-gold with a coat of arms", uk: "Чорно-червоно-золотий з гербом", ar: "أسود-أحمر-ذهبي مع شعار", tr: "Armalı siyah-kırmızı-altın", ru: "Чёрно-красно-золотой с гербом" },
      { de: "Schwarz-Rot-Gold, drei Streifen, ohne Wappen", en: "Black-red-gold, three stripes, no coat of arms", uk: "Чорно-червоно-золотий, три смуги, без герба", ar: "أسود-أحمر-ذهبي، ثلاثة خطوط، بدون شعار", tr: "Armasız, üç şeritli siyah-kırmızı-altın", ru: "Чёрно-красно-золотой, три полосы, без герба" },
    ],
    correct: 2,
    why: { de: "Die deutsche Flagge: drei waagerechte Streifen Schwarz-Rot-Gold, ohne Wappen.", en: "The German flag: three horizontal stripes, black-red-gold, no coat of arms.", uk: "Німецький прапор: три горизонтальні смуги — чорна, червона, золота, без герба.", ar: "العلم الألماني: ثلاثة خطوط أفقية أسود-أحمر-ذهبي، بدون شعار.", tr: "Alman bayrağı: Yatay üç şerit siyah-kırmızı-altın, armasız.", ru: "Флаг Германии: три горизонтальные полосы — чёрная, красная, золотая, без герба." },
  },
  {
    id: "coat-eagle", drill: { de: "Wappen", en: "Coats of arms", uk: "Герби", ar: "الشعارات", tr: "Armalar", ru: "Гербы" },
    prompt: { de: "Welches ist das Wappen der Bundesrepublik Deutschland?", en: "Which is the coat of arms of the Federal Republic of Germany?", uk: "Який герб Федеративної Республіки Німеччина?", ar: "أي شعار هو شعار جمهورية ألمانيا الاتحادية؟", tr: "Almanya Federal Cumhuriyeti arması hangisi?", ru: "Какой герб Федеративной Республики Германия?" },
    art: "eagle", options: [
      { de: "Schwarzer Adler auf Gold", en: "Black eagle on gold", uk: "Чорний орел на золоті", ar: "نسر أسود على ذهبي", tr: "Altın üzerinde siyah kartal", ru: "Чёрный орёл на золоте" },
      { de: "Hammer und Zirkel auf Rot", en: "Hammer and compass on red", uk: "Молот і циркуль на червоному", ar: "مطرقة وفرجار على أحمر", tr: "Kırmızı üzerinde çekiç ve pergel", ru: "Молот и циркуль на красном" },
      { de: "Weiß-blaue Rauten", en: "White-blue diamonds", uk: "Біло-сині ромби", ar: "معينات بيضاء-زرقاء", tr: "Beyaz-mavi baklavalar", ru: "Бело-синие ромбы" },
    ],
    correct: 0,
    why: { de: "Das Bundeswappen: schwarzer Adler auf goldenem Grund. Merke: Adler = Bundesrepublik.", en: "The federal coat of arms: a black eagle on gold. Remember: eagle = Federal Republic.", uk: "Федеральний герб: чорний орел на золоті. Запам'ятайте: орел = Федеративна Республіка.", ar: "الشعار الاتحادي: نسر أسود على ذهبي. تذكّر: النسر = الجمهورية الاتحادية.", tr: "Federal arma: Altın üzerinde siyah kartal. Unutma: Kartal = Federal Cumhuriyet.", ru: "Федеральный герб: чёрный орёл на золоте. Запомните: орёл = Федеративная Республика." },
  },
  {
    id: "coat-ddr", drill: { de: "Wappen", en: "Coats of arms", uk: "Герби", ar: "الشعارات", tr: "Armalar", ru: "Гербы" },
    prompt: { de: "Welches war das Wappen der DDR?", en: "Which was the coat of arms of the GDR?", uk: "Який був герб НДР?", ar: "أي شعار كان شعار ألمانيا الشرقية؟", tr: "DDR arması hangisiydi?", ru: "Какой был герб ГДР?" },
    art: "ddrcoat", options: [
      { de: "Schwarzer Adler auf Gold", en: "Black eagle on gold", uk: "Чорний орел на золоті", ar: "نسر أسود على ذهبي", tr: "Altın üzerinde siyah kartal", ru: "Чёрный орёл на золоте" },
      { de: "Hammer, Zirkel und Ährenkranz auf Rot", en: "Hammer, compass and ears of corn on red", uk: "Молот, циркуль і колосся на червоному", ar: "مطرقة وفرجار وسنابل على أحمر", tr: "Kırmızı üzerinde çekiç, pergel ve başak çelengi", ru: "Молот, циркуль и колосья на красном" },
      { de: "Weiß-blaue Rauten", en: "White-blue diamonds", uk: "Біло-сині ромби", ar: "معينات بيضاء-زرقاء", tr: "Beyaz-mavi baklavalar", ru: "Бело-синие ромбы" },
    ],
    correct: 1,
    why: { de: "Das DDR-Wappen: Hammer, Zirkel und Ährenkranz auf rotem Grund.", en: "The GDR coat of arms: hammer, compass and ears of corn on red.", uk: "Герб НДР: молот, циркуль і колосся на червоному.", ar: "شعار ألمانيا الشرقية: مطرقة وفرجار وسنابل على أحمر.", tr: "DDR arması: Kırmızı üzerinde çekiç, pergel ve başak çelengi.", ru: "Герб ГДР: молот, циркуль и колосья на красном." },
  },
  {
    id: "coat-bavaria", drill: { de: "Wappen", en: "Coats of arms", uk: "Герби", ar: "الشعارات", tr: "Armalar", ru: "Гербы" },
    prompt: { de: "Welches Wappen gehört zum Freistaat Bayern?", en: "Which coat of arms belongs to the Free State of Bavaria?", uk: "Який герб належить Вільній державі Баварія?", ar: "أي شعار يخص ولاية بافاريا الحرة؟", tr: "Bavyera Özgür Devleti arması hangisi?", ru: "Какой герб принадлежит Свободному государству Бавария?" },
    art: "bavaria", options: [
      { de: "Schwarzer Adler auf Gold", en: "Black eagle on gold", uk: "Чорний орел на золоті", ar: "نسر أسود على ذهبي", tr: "Altın üzerinde siyah kartal", ru: "Чёрный орёл на золоте" },
      { de: "Hammer und Zirkel auf Rot", en: "Hammer and compass on red", uk: "Молот і циркуль на червоному", ar: "مطرقة وفرجار على أحمر", tr: "Kırmızı üzerinde çekiç ve pergel", ru: "Молот и циркуль на красном" },
      { de: "Weiß-blaue Rauten", en: "White-blue diamonds", uk: "Біло-сині ромби", ar: "معينات بيضاء-زرقاء", tr: "Beyaz-mavi baklavalar", ru: "Бело-синие ромбы" },
    ],
    correct: 2,
    why: { de: "Bayern: weiß-blaue Rauten. Merke: Rauten = Bayern.", en: "Bavaria: white-blue diamonds. Remember: diamonds = Bavaria.", uk: "Баварія: біло-сині ромби. Запам'ятайте: ромби = Баварія.", ar: "بافاريا: معينات بيضاء-زرقاء. تذكّر: المعينات = بافاريا.", tr: "Bavyera: Beyaz-mavi baklavalar. Unutma: Baklava = Bavyera.", ru: "Бавария: бело-синие ромбы. Запомните: ромбы = Бавария." },
  },
  {
    id: "ballot", drill: { de: "Stimmzettel", en: "Ballot papers", uk: "Бюлетені", ar: "أوراق الاقتراع", tr: "Oy pusulaları", ru: "Бюллетени" },
    prompt: { de: "Welcher Stimmzettel ist gültig? (Übungsbeispiel mit gezeichneten Stimmzetteln.)", en: "Which ballot paper is valid? (Practice example with drawn ballot papers.)", uk: "Який бюлетень дійсний? (Навчальний приклад — справжні зображення в каталозі BAMF.)", ar: "أي ورقة اقتراع صالحة؟ (مثال تدريبي — الصور الحقيقية في كتالوج BAMF.)", tr: "Hangi oy pusulası geçerli? (Alıştırma örneği — gerçek görseller BAMF kataloğunda.)", ru: "Какой бюллетень действителен? (Учебный пример — настоящие изображения в каталоге BAMF.)" },
    art: "ballot", options: [
      { de: "Bild 1", en: "Picture 1", uk: "Малюнок 1", ar: "الصورة 1", tr: "Resim 1", ru: "Картинка 1" },
      { de: "Bild 2", en: "Picture 2", uk: "Малюнок 2", ar: "الصورة 2", tr: "Resim 2", ru: "Картинка 2" },
      { de: "Bild 3", en: "Picture 3", uk: "Малюнок 3", ar: "الصورة 3", tr: "Resim 3", ru: "Картинка 3" },
      { de: "Bild 4", en: "Picture 4", uk: "Малюнок 4", ar: "الصورة 4", tr: "Resim 4", ru: "Картинка 4" },
    ],
    correct: 0,
    why: { de: "Gültig ist ein Stimmzettel mit genau einem Kreuz in genau einem Kästchen. Zwei Kreuze oder kein Kreuz = ungültig.", en: "A ballot is valid with exactly one cross in exactly one box. Two crosses or no cross = invalid.", uk: "Бюлетень дійсний з рівно одним хрестиком в одній клітинці. Два хрестики або жодного = недійсний.", ar: "ورقة الاقتراع صالحة بوجود علامة واحدة فقط في مربع واحد. علامتان أو لا علامة = غير صالحة.", tr: "Oy pusulası, tam bir kutucukta tek bir çarpı işaretiyle geçerlidir. İki çarpı veya hiç çarpı = geçersiz.", ru: "Бюллетень действителен при ровно одном крестике в одной клетке. Два крестика или ни одного = недействителен." },
  },
  {
    id: "map-bayern", drill: { de: "Karte", en: "Map", uk: "Карта", ar: "الخريطة", tr: "Harita", ru: "Карта" },
    prompt: { de: "Tippe auf Bayern auf der Karte.", en: "Tap Bavaria on the map.", uk: "Натисніть Баварію на карті.", ar: "اضغط على بافاريا على الخريطة.", tr: "Haritada Bavyera'ya dokun.", ru: "Нажмите Баварию на карте." },
    art: "map", target: "BY", options: [], correct: 0,
    why: { de: "Bayern liegt im Südosten – das große Bundesland unten rechts. Merke: BY = Bayern.", en: "Bavaria is in the south-east — the big state at the bottom right. Remember: BY = Bavaria.", uk: "Баварія на південному сході — велика земля внизу праворуч. Запам'ятайте: BY = Баварія.", ar: "بافاريا في الجنوب الشرقي — الولاية الكبيرة أسفل اليمين. تذكّر: BY = بافاريا.", tr: "Bavyera güneydoğuda — sağ alttaki büyük eyalet. Unutma: BY = Bavyera.", ru: "Бавария на юго-востоке — большая земля внизу справа. Запомните: BY = Бавария." },
  },
  {
    id: "map-berlin", drill: { de: "Karte", en: "Map", uk: "Карта", ar: "الخريطة", tr: "Harita", ru: "Карта" },
    prompt: { de: "Tippe auf Berlin auf der Karte.", en: "Tap Berlin on the map.", uk: "Натисніть Берлін на карті.", ar: "اضغط على برلين على الخريطة.", tr: "Haritada Berlin'e dokun.", ru: "Нажмите Берлин на карте." },
    art: "map", target: "BE", options: [], correct: 0,
    why: { de: "Berlin ist die kleine Hauptstadt mitten in Brandenburg, im Nordosten. Merke: BE = Berlin.", en: "Berlin is the small capital inside Brandenburg, in the north-east. Remember: BE = Berlin.", uk: "Берлін — маленька столиця всередині Бранденбурга, на північному сході. Запам'ятайте: BE = Берлін.", ar: "برلين هي العاصمة الصغيرة داخل براندنبورغ، في الشمال الشرقي. تذكّر: BE = برلين.", tr: "Berlin, kuzeydoğuda Brandenburg'un içindeki küçük başkent. Unutma: BE = Berlin.", ru: "Берлин — маленькая столица внутри Бранденбурга, на северо-востоке. Запомните: BE = Берлин." },
  },
  {
    id: "map-hamburg", drill: { de: "Karte", en: "Map", uk: "Карта", ar: "الخريطة", tr: "Harita", ru: "Карта" },
    prompt: { de: "Tippe auf Hamburg auf der Karte.", en: "Tap Hamburg on the map.", uk: "Натисніть Гамбург на карті.", ar: "اضغط على هامبورغ على الخريطة.", tr: "Haritada Hamburg'a dokun.", ru: "Нажмите Гамбург на карте." },
    art: "map", target: "HH", options: [], correct: 0,
    why: { de: "Hamburg liegt im Norden, an der Elbe – klein, direkt unter Schleswig-Holstein. Merke: HH = Hamburg.", en: "Hamburg is in the north, on the Elbe — small, just below Schleswig-Holstein. Remember: HH = Hamburg.", uk: "Гамбург на півночі, на Ельбі — маленький, просто під Шлезвіг-Гольштейном. Запам'ятайте: HH = Гамбург.", ar: "هامبورغ في الشمال، على نهر إلبه — صغيرة، أسفل شليسفيغ-هولشتاين مباشرة. تذكّر: HH = هامبورغ.", tr: "Hamburg kuzeyde, Elbe kıyısında — küçük, Schleswig-Holstein'ın hemen altında. Unutma: HH = Hamburg.", ru: "Гамбург на севере, на Эльбе — маленький, прямо под Шлезвиг-Гольштейном. Запомните: HH = Гамбург." },
  },
  {
    id: "map-sachsen", drill: { de: "Karte", en: "Map", uk: "Карта", ar: "الخريطة", tr: "Harita", ru: "Карта" },
    prompt: { de: "Tippe auf Sachsen auf der Karte.", en: "Tap Saxony on the map.", uk: "Натисніть Саксонію на карті.", ar: "اضغط على ساكسونيا على الخريطة.", tr: "Haritada Saksonya'ya dokun.", ru: "Нажмите Саксонию на карте." },
    art: "map", target: "SN", options: [], correct: 0,
    why: { de: "Sachsen liegt im Osten, an der Grenze zu Tschechien und Polen. Merke: SN = Sachsen.", en: "Saxony is in the east, on the border with Czechia and Poland. Remember: SN = Saxony.", uk: "Саксонія на сході, на кордоні з Чехією та Польщею. Запам'ятайте: SN = Саксонія.", ar: "ساكسونيا في الشرق، على الحدود مع التشيك وبولندا. تذكّر: SN = ساكسونيا.", tr: "Saksonya doğuda, Çekya ve Polonya sınırında. Unutma: SN = Saksonya.", ru: "Саксония на востоке, на границе с Чехией и Польшей. Запомните: SN = Саксония." },
  },
];

export default function PictureCoach({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [mapPicked, setMapPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const [done, setDone] = useState(false);
  const [best, setBest] = useState(0);
  useEffect(() => { try { setBest(parseInt(localStorage.getItem(KEY) ?? "0", 10) || 0); } catch { /* ignore */ } }, []);
  const q = QUESTIONS[idx];
  const isMap = q.art === "map";
  const revealed = isMap ? mapPicked !== null : picked !== null;
  const isRight = isMap ? mapPicked === q.target : picked === q.correct;
  const finish = () => {
    const score = right + (isRight ? 1 : 0);
    setDone(true);
    if (score > best) { setBest(score); try { localStorage.setItem(KEY, String(score)); } catch { /* ignore */ } }
  };
  const next = () => {
    if (isRight) setRight((r) => r + 1);
    if (idx + 1 >= QUESTIONS.length) finish();
    else { setIdx(idx + 1); setPicked(null); setMapPicked(null); }
  };
  const restart = () => { setIdx(0); setPicked(null); setMapPicked(null); setRight(0); setDone(false); };
  const art = () => {
    switch (q.art) {
      case "eu": return <FlagEU />;
      case "ddr": return <FlagDDR />;
      case "brd": return <FlagBRD />;
      case "eagle": return <CoatEagle />;
      case "ddrcoat": return <CoatDDR />;
      case "bavaria": return <CoatBavaria />;
      case "ballot": return (
        <div className="flex flex-wrap justify-center gap-3">
          <Ballot crosses={[0]} label="Bild 1" /><Ballot crosses={[0, 1]} label="Bild 2" />
          <Ballot crosses={[]} label="Bild 3" /><Ballot crosses={[1]} label="Bild 4" />
        </div>
      );
      case "map": return <TileMap target={q.target ?? ""} picked={mapPicked} onPick={setMapPicked} reveal={revealed} />;
    }
  };
  if (done) {
    const score = right + (isRight ? 1 : 0);
    return (
      <div className="py-8 text-center">
        <div className="text-6xl" aria-hidden>🎉</div>
        <h2 className="serif mt-3 text-3xl font-bold">{score}/{QUESTIONS.length} {S({ de: "richtig", en: "correct", uk: "правильно", ar: "صحيح", tr: "doğru", ru: "верно" }, lang)}</h2>
        <p className="mt-2">{S({ de: "Beste Punktzahl", en: "Best score", uk: "Найкращий результат", ar: "أفضل نتيجة", tr: "En iyi skor", ru: "Лучший результат" }, lang)}: {Math.max(best, score)}/{QUESTIONS.length}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={restart} className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">{S({ de: "Nochmal", en: "Again", uk: "Ще раз", ar: "مرة أخرى", tr: "Tekrar", ru: "Ещё раз" }, lang)}</button>
          <button type="button" onClick={onClose} className="rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)]">{S({ de: "Fertig", en: "Done", uk: "Готово", ar: "تم", tr: "Bitti", ru: "Готово" }, lang)}</button>
        </div>
      </div>
    );
  }
  return (
    <div>
      <button type="button" onClick={onClose} className="rounded-xl bg-[var(--surface2)] px-4 py-2.5 font-bold">← {S({ de: "Zurück", en: "Back", uk: "Назад", ar: "رجوع", tr: "Geri", ru: "Назад" }, lang)}</button>
      <h2 className="serif mt-4 text-3xl font-bold">🖼️ {S({ de: "Bilder-Trainer", en: "Picture Coach", uk: "Тренер картинок", ar: "مدرب الصور", tr: "Resim Antrenörü", ru: "Тренер картинок" }, lang)}</h2>
      <p className="mt-2 text-[var(--dim)]">{S({ de: "Flaggen, Wappen, Stimmzettel und Karte – gezeichnet, nicht kopiert. Die gleichen Bilder siehst du auch in den echten Fragen – tippe zum Vergrößern.", en: "Flags, coats of arms, ballot papers and the map — drawn, not copied. You see the same pictures in the real questions — tap to enlarge.", uk: "Прапори, герби, бюлетені та карта — намальовані, не скопійовані. Ті самі зображення — у справжніх питаннях.", ar: "الأعلام والشعارات وأوراق الاقتراع والخريطة — مرسومة، غير منسوخة. ترى الصور نفسها في الأسئلة الحقيقية.", tr: "Bayraklar, armalar, oy pusulaları ve harita — çizilmiş, kopyalanmamış. Aynı görselleri gerçek sorularda da görürsün.", ru: "Флаги, гербы, бюллетени и карта — нарисованы, не скопированы. Те же изображения — в настоящих вопросах." }, lang)}</p>
      <p className="mt-3 text-sm font-bold">{S(q.drill, lang)} · {idx + 1}/{QUESTIONS.length} · {S({ de: "Beste Punktzahl", en: "Best score", uk: "Найкращий результат", ar: "أفضل نتيجة", tr: "En iyi skor", ru: "Лучший результат" }, lang)}: {best}/{QUESTIONS.length}</p>
      <div className="mt-4 flex justify-center">{art()}</div>
      <p className="serif mt-4 text-2xl font-bold leading-snug" dir="ltr" lang="de">{S(q.prompt, lang)}</p>
      {!isMap && (
        <div className="mt-4 space-y-2.5">
          {q.options.map((o, pos) => {
            const isCorrect = pos === q.correct;
            const isPicked = picked === pos;
            const cls = revealed && isCorrect ? "border-[var(--green)] bg-[var(--green-bg)]"
              : revealed && isPicked ? "border-[var(--accent)] bg-[var(--red-bg)]"
              : isPicked ? "border-[var(--text)] bg-[var(--surface2)]"
              : "border-[var(--border)] bg-[var(--surface)]";
            return (
              <button key={pos} type="button" disabled={revealed} onClick={() => setPicked(pos)}
                className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left text-[17px] font-medium ${cls}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold" aria-hidden>
                  {revealed && isCorrect ? "✓" : revealed && isPicked ? "✗" : "ABCD"[pos]}
                </span>
                <span>{S(o, lang)}</span>
              </button>
            );
          })}
        </div>
      )}
      {revealed && (
        <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" role="status">
          <p className="serif text-xl font-bold">{isRight ? `✓ ${S({ de: "Richtig", en: "Correct", uk: "Правильно", ar: "صحيح", tr: "Doğru", ru: "Верно" }, lang)}` : `✗ ${S({ de: "Nicht ganz – die richtige Antwort ist markiert.", en: "Not quite — the right answer is marked.", uk: "Не зовсім — правильна відповідь позначена.", ar: "ليس تماماً — الإجابة الصحيحة معلَّمة.", tr: "Tam değil — doğru cevap işaretli.", ru: "Не совсем — правильный ответ отмечен." }, lang)}`}</p>
          <p className="mt-2">{S(q.why, lang)}</p>
          <button type="button" onClick={next} className="mt-4 rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)]">
            {idx + 1 >= QUESTIONS.length ? S({ de: "Ergebnis ansehen →", en: "See result →", uk: "Дивитися результат →", ar: "عرض النتيجة ←", tr: "Sonucu gör →", ru: "Смотреть результат →" }, lang) : S({ de: "Weiter →", en: "Next →", uk: "Далі →", ar: "التالي ←", tr: "İleri →", ru: "Дальше →" }, lang)}
          </button>
        </div>
      )}
    </div>
  );
}
