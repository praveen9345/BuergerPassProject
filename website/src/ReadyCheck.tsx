// "Einbürgerungs-Check" — BuergerPass's free killer feature.
// 2-minute wizard: can I apply now, and what is still missing?
// Verdict (green / amber / red) + earliest application date (5-year rule,
// 3-year §9 spouse route) + personal document checklist (tick-boxes, saved
// locally) + livelihood calculator (income vs household SGB-II need,
// Regelsatz €563 in 2026) + €255 fee and where to apply. All 6 languages.
// Guide, not legal advice — the authority decides. No account, works offline.
import { useEffect, useState } from "react";
import type { Lang } from "./api";

type L6 = Record<Lang, string>;
const S = (m: L6, lang: Lang) => m[lang];

const CHECK_KEY = "buergerpass-readycheck-v1";
const REGELSATZ_2026 = 563;

const DOCS: { key: string; label: L6 }[] = [
  { key: "passport", label: { de: "Reisepass oder Personalausweis", en: "Passport or ID card", uk: "Закордонний паспорт або посвідчення", ar: "جواز السفر أو بطاقة الهوية", tr: "Pasaport veya kimlik kartı", ru: "Загранпаспорт или удостоверение личности" } },
  { key: "permit", label: { de: "Aufenthaltserlaubnis / Niederlassungserlaubnis", en: "Residence permit / settlement permit", uk: "Дозвіл на проживання", ar: "تصريح الإقامة", tr: "Oturma izni", ru: "Вид на жительство" } },
  { key: "b1", label: { de: "B1-Zertifikat (Deutsch)", en: "B1 German certificate", uk: "Сертифікат B1 з німецької", ar: "شهادة B1 في الألمانية", tr: "B1 Almanca sertifikası", ru: "Сертификат B1 по немецкому" } },
  { key: "test", label: { de: "Einbürgerungstest-Zertifikat (33 Fragen, 17 richtig)", en: "Citizenship test certificate (33 questions, 17 correct)", uk: "Сертифікат тесту на громадянство (33 питання, 17 правильних)", ar: "شهادة اختبار التجنس (33 سؤالاً، 17 إجابة صحيحة)", tr: "Vatandaşlık testi sertifikası (33 soru, 17 doğru)", ru: "Сертификат теста на гражданство (33 вопроса, 17 верных)" } },
  { key: "income", label: { de: "Einkommensnachweise (letzte 3 Gehaltsabrechnungen)", en: "Proof of income (last 3 payslips)", uk: "Підтвердження доходу (3 останні зарплатні відомості)", ar: "إثبات الدخل (آخر 3 كشوف راتب)", tr: "Gelir belgesi (son 3 maaş bordrosu)", ru: "Подтверждение дохода (3 последние расчётных листка)" } },
  { key: "rent", label: { de: "Mietvertrag", en: "Rent contract", uk: "Договір оренди", ar: "عقد الإيجار", tr: "Kira sözleşmesi", ru: "Договор аренды" } },
  { key: "birth", label: { de: "Geburtsurkunden (Kinder)", en: "Birth certificates (children)", uk: "Свідоцтва про народження (діти)", ar: "شهادات الميلاد (الأطفال)", tr: "Doğum belgeleri (çocuklar)", ru: "Свидетельства о рождении (дети)" } },
  { key: "marriage", label: { de: "Heiratsurkunde (wenn verheiratet)", en: "Marriage certificate (if married)", uk: "Свідоцтво про шлюб (якщо одружені)", ar: "شهادة الزواج (إذا كنت متزوجاً)", tr: "Evlilik cüzdanı (evliyseniz)", ru: "Свидетельство о браке (если в браке)" } },
  { key: "record", label: { de: "Führungszeugnis (wenn die Behörde es verlangt)", en: "Police clearance certificate (if the authority asks)", uk: "Довідка про несудимість (якщо вимагатиме орган)", ar: "شهادة حسن السيرة (إذا طلبتها الجهة)", tr: "Adli sicil kaydı (yetkili makam isterse)", ru: "Справка о несудимости (если потребует орган)" } },
];

function fmtDate(d: Date, lang: Lang) {
  return d.toLocaleDateString(lang === "de" ? "de-DE" : lang === "en" ? "en-GB" : lang === "uk" ? "uk-UA" : lang === "ar" ? "ar-EG" : lang === "tr" ? "tr-TR" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
function eur(n: number) { return `${Math.round(n).toLocaleString("de-DE")} €`; }

export default function ReadyCheck({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const [arrival, setArrival] = useState("");
  const [married, setMarried] = useState<boolean | null>(null);
  const [b1, setB1] = useState<"yes" | "no" | "notyet" | null>(null);
  const [income, setIncome] = useState("");
  const [rent, setRent] = useState("");
  const [household, setHousehold] = useState(1);
  const [convictions, setConvictions] = useState<boolean | null>(null);
  const [buergergeld, setBuergergeld] = useState<boolean | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(CHECK_KEY) ?? "{}") as Record<string, boolean>); } catch { /* ignore */ } }, []);
  const toggleDoc = (key: string) => {
    const next = { ...done, [key]: !done[key] };
    setDone(next);
    try { localStorage.setItem(CHECK_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const arrivalDate = arrival ? new Date(`${arrival}T12:00:00`) : null;
  const years = married ? 3 : 5;
  const earliest = arrivalDate ? new Date(arrivalDate.getFullYear() + years, arrivalDate.getMonth(), arrivalDate.getDate()) : null;
  const today = new Date();
  const datePassed = earliest ? earliest <= today : false;
  const incomeNum = parseInt(income.replace(/[^0-9]/g, ""), 10) || 0;
  const rentNum = parseInt(rent.replace(/[^0-9]/g, ""), 10) || 0;
  // Simplified SGB-II need: Regelsatz €563 (2026) for the first person,
  // + €400 per extra person, + rent. A rough guide, not the authority's maths.
  const need = REGELSATZ_2026 + 400 * (household - 1) + rentNum;
  const livelihoodOk = incomeNum > 0 && incomeNum >= need;
  const blocked = buergergeld === true || convictions === true;
  const ready = !blocked && datePassed && b1 === "yes" && livelihoodOk;
  const hasInput = !!arrivalDate || married !== null || b1 !== null;
  const verdict: "green" | "amber" | "red" | null = !hasInput ? null : blocked ? "red" : ready ? "green" : "amber";
  const docsDone = DOCS.filter((d) => done[d.key]).length;

  const verdictText = verdict && earliest
    ? `${S({ de: "Einbürgerungs-Check", en: "Citizenship Ready-Check", uk: "Перевірка готовності", ar: "فحص الجاهزية للتجنس", tr: "Vatandaşlık Hazırlık Kontrolü", ru: "Проверка готовности к гражданству" }, lang)}: ${verdict === "green"
      ? S({ de: "Du kannst den Antrag stellen", en: "You can apply now", uk: "Ви можете подавати заяву", ar: "يمكنك تقديم الطلب الآن", tr: "Şimdi başvurabilirsin", ru: "Вы можете подавать заявление" }, lang)
      : verdict === "amber"
        ? S({ de: "Noch nicht – dir fehlt etwas", en: "Not yet — something is still missing", uk: "Ще ні — чогось бракує", ar: "ليس بعد — ما زال ينقصك شيء", tr: "Henüz değil — bir şey eksik", ru: "Пока нет — чего-то не хватает" }, lang)
        : S({ de: "Antrag derzeit blockiert", en: "Application currently blocked", uk: "Заяву зараз заблоковано", ar: "الطلب محظور حالياً", tr: "Başvuru şu anda engelleniyor", ru: "Заявление сейчас заблокировано" }, lang)}. ${S({ de: "Frühester Antrag", en: "Earliest application", uk: "Найраніша заява", ar: "أقرب موعد للتقديم", tr: "En erken başvuru", ru: "Самая ранняя подача" }, lang)}: ${fmtDate(earliest, lang)}.`
    : "";
  const copyVerdict = async () => {
    try { await navigator.clipboard.writeText(verdictText); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* ignore */ }
  };

  const yesNo = (v: boolean | null, set: (b: boolean) => void, id: string) => (
    <div className="mt-2 flex gap-2" role="group" aria-label={id}>
      <button type="button" aria-pressed={v === true} onClick={() => set(true)} className={`rounded-xl px-5 py-3 font-bold ${v === true ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>{S({ de: "Ja", en: "Yes", uk: "Так", ar: "نعم", tr: "Evet", ru: "Да" }, lang)}</button>
      <button type="button" aria-pressed={v === false} onClick={() => set(false)} className={`rounded-xl px-5 py-3 font-bold ${v === false ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>{S({ de: "Nein", en: "No", uk: "Ні", ar: "لا", tr: "Hayır", ru: "Нет" }, lang)}</button>
    </div>
  );
  const field = (label: L6, body: React.ReactNode) => (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="font-bold">{S(label, lang)}</p>
      {body}
    </div>
  );

  return (
    <div>
      <button type="button" onClick={onClose} className="rounded-xl bg-[var(--surface2)] px-4 py-2.5 font-bold">← {S({ de: "Zurück", en: "Back", uk: "Назад", ar: "رجوع", tr: "Geri", ru: "Назад" }, lang)}</button>
      <h2 className="serif mt-4 text-3xl font-bold">✅ {S({ de: "Einbürgerungs-Check", en: "Citizenship Ready-Check", uk: "Перевірка готовності", ar: "فحص الجاهزية للتجنس", tr: "Vatandaşlık Hazırlık Kontrolü", ru: "Проверка готовности к гражданству" }, lang)}</h2>
      <p className="mt-2 text-[var(--dim)]">{S({ de: "2 Minuten: Kann ich jetzt den Antrag stellen – und was fehlt mir noch? Keine Anmeldung, nichts verlässt dein Gerät.", en: "2 minutes: can I apply now — and what is still missing? No account, nothing leaves your device.", uk: "2 хвилини: чи можу я подати заяву зараз — і чого ще бракує? Без акаунта, нічого не покидає ваш пристрій.", ar: "دقيقتان: هل يمكنني التقديم الآن — وما الذي ما زال ينقصني؟ بدون حساب، ولا شيء يغادر جهازك.", tr: "2 dakika: Şimdi başvurabilir miyim — ve ne eksik? Hesap yok, hiçbir şey cihazından çıkmaz.", ru: "2 минуты: могу ли я подать заявление сейчас — и чего ещё не хватает? Без аккаунта, ничего не покидает ваше устройство." }, lang)}</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {field({ de: "Wann bist du nach Deutschland gekommen?", en: "When did you arrive in Germany?", uk: "Коли ви приїхали до Німеччини?", ar: "متى وصلت إلى ألمانيا؟", tr: "Almanya'ya ne zaman geldin?", ru: "Когда вы приехали в Германию?" },
          <input type="date" value={arrival} onChange={(e) => setArrival(e.target.value)} className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3" />)}
        {field({ de: "Mit einer Deutschen / einem Deutschen verheiratet?", en: "Married to a German citizen?", uk: "Одружені з громадянином/громадянкою Німеччини?", ar: "متزوج(ة) من مواطن(ة) ألماني(ة)؟", tr: "Bir Alman vatandaşıyla evli misin?", ru: "В браке с гражданином/гражданкой Германии?" }, yesNo(married, setMarried, "married"))}
        {field({ de: "Deutsch B1 – hast du das Zertifikat?", en: "German B1 — do you have the certificate?", uk: "Німецька B1 — чи є у вас сертифікат?", ar: "الألمانية B1 — هل لديك الشهادة؟", tr: "Almanca B1 — sertifikan var mı?", ru: "Немецкий B1 — есть ли у вас сертификат?" },
          <div className="mt-2 flex flex-wrap gap-2">
            {(["yes", "no", "notyet"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={b1 === v} onClick={() => setB1(v)}
                className={`rounded-xl px-4 py-3 font-bold ${b1 === v ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>
                {v === "yes" ? S({ de: "Ja, habe ich", en: "Yes, I have it", uk: "Так, маю", ar: "نعم، لدي", tr: "Evet, var", ru: "Да, есть" }, lang)
                  : v === "no" ? S({ de: "Nein", en: "No", uk: "Ні", ar: "لا", tr: "Hayır", ru: "Нет" }, lang)
                    : S({ de: "Noch nicht", en: "Not yet", uk: "Ще ні", ar: "ليس بعد", tr: "Henüz değil", ru: "Пока нет" }, lang)}
              </button>
            ))}
          </div>)}
        {field({ de: "Nettoeinkommen pro Monat (€)", en: "Net income per month (€)", uk: "Чистий дохід на місяць (€)", ar: "صافي الدخل الشهري (€)", tr: "Aylık net gelir (€)", ru: "Чистый доход в месяц (€)" },
          <input inputMode="numeric" value={income} onChange={(e) => setIncome(e.target.value.replace(/[^0-9]/g, ""))} placeholder="z. B. 2200" className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3" />)}
        {field({ de: "Miete pro Monat (€, warm)", en: "Rent per month (€, incl. heating)", uk: "Оренда на місяць (€, з опаленням)", ar: "الإيجار الشهري (€، شامل التدفئة)", tr: "Aylık kira (€, ısınma dahil)", ru: "Аренда в месяц (€, с отоплением)" },
          <input inputMode="numeric" value={rent} onChange={(e) => setRent(e.target.value.replace(/[^0-9]/g, ""))} placeholder="z. B. 850" className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3" />)}
        {field({ de: "Wie viele Personen leben in deinem Haushalt?", en: "How many people live in your household?", uk: "Скільки людей у вашому домогосподарстві?", ar: "كم عدد الأشخاص في أسرتك؟", tr: "Hanende kaç kişi yaşıyor?", ru: "Сколько человек в вашем домохозяйстве?" },
          <div className="mt-2 flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button key={n} type="button" aria-pressed={household === n} onClick={() => setHousehold(n)}
                className={`h-12 w-12 rounded-xl font-bold ${household === n ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>{n}</button>
            ))}
          </div>)}
        {field({ de: "Verurteilungen oder laufende Strafverfahren?", en: "Convictions or ongoing criminal proceedings?", uk: "Судимості чи відкриті кримінальні справи?", ar: "إدانات أو إجراءات جنائية جارية؟", tr: "Mahkûmiyet veya devam eden ceza davası?", ru: "Судимости или текущие уголовные дела?" }, yesNo(convictions, setConvictions, "convictions"))}
        {field({ de: "Beziehst du Bürgergeld?", en: "Do you receive Bürgergeld (citizen's benefit)?", uk: "Чи отримуєте ви Bürgergeld?", ar: "هل تتلقى Bürgergeld؟", tr: "Bürgergeld alıyor musun?", ru: "Получаете ли вы Bürgergeld?" }, yesNo(buergergeld, setBuergergeld, "buergergeld"))}
      </div>

      {verdict && (
        <div className="mt-6" role="status">
          <div className="rounded-3xl p-6" style={{
            background: verdict === "green" ? "#dcfce7" : verdict === "amber" ? "#fef3c7" : "#fee2e2",
            color: verdict === "green" ? "#14532d" : verdict === "amber" ? "#78350f" : "#7f1d1d",
          }}>
            <p className="text-3xl font-extrabold">
              {verdict === "green" ? S({ de: "🟢 Du kannst den Antrag stellen", en: "🟢 You can apply now", uk: "🟢 Ви можете подавати заяву", ar: "🟢 يمكنك تقديم الطلب الآن", tr: "🟢 Şimdi başvurabilirsin", ru: "🟢 Вы можете подавать заявление" }, lang)
                : verdict === "amber" ? S({ de: "🟡 Noch nicht – dir fehlt etwas", en: "🟡 Not yet — something is still missing", uk: "🟡 Ще ні — чогось бракує", ar: "🟡 ليس بعد — ما زال ينقصك شيء", tr: "🟡 Henüz değil — bir şey eksik", ru: "🟡 Пока нет — чего-то не хватает" }, lang)
                  : S({ de: "🔴 Antrag derzeit blockiert", en: "🔴 Application currently blocked", uk: "🔴 Заяву зараз заблоковано", ar: "🔴 الطلب محظور حالياً", tr: "🔴 Başvuru şu anda engelleniyor", ru: "🔴 Заявление сейчас заблокировано" }, lang)}
            </p>
            {earliest && (
              <p className="mt-3 text-lg font-bold">
                {S({ de: "Frühester Antrag", en: "Earliest application", uk: "Найраніша заява", ar: "أقرب موعد للتقديم", tr: "En erken başvuru", ru: "Самая ранняя подача" }, lang)}: {fmtDate(earliest, lang)}
                {" "}{married
                  ? S({ de: "(3-Jahre-Regel, §9 – verheiratet mit einem deutschen Staatsangehörigen)", en: "(3-year rule, §9 — married to a German citizen)", uk: "(правило 3 років, §9 — у шлюбі з громадянином Німеччини)", ar: "(قاعدة 3 سنوات، §9 — متزوج من مواطن ألماني)", tr: "(3 yıl kuralı, §9 — Alman vatandaşıyla evli)", ru: "(правило 3 лет, §9 — в браке с гражданином Германии)" }, lang)
                  : S({ de: "(5-Jahre-Regel, §10)", en: "(5-year rule, §10)", uk: "(правило 5 років, §10)", ar: "(قاعدة 5 سنوات، §10)", tr: "(5 yıl kuralı, §10)", ru: "(правило 5 лет, §10)" }, lang)}
              </p>
            )}
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed">
              {!datePassed && earliest && <li>{S({ de: "Wartezeit: Du musst noch bis zum obigen Datum warten.", en: "Waiting time: you still have to wait until the date above.", uk: "Термін очікування: треба дочекатися дати вище.", ar: "فترة الانتظار: ما زال عليك الانتظار حتى التاريخ أعلاه.", tr: "Bekleme süresi: Yukarıdaki tarihe kadar beklemen gerekiyor.", ru: "Срок ожидания: нужно дождаться даты выше." }, lang)}</li>}
              {b1 !== "yes" && <li>{S({ de: "Deutsch B1 fehlt – ohne B1-Zertifikat kein Antrag.", en: "German B1 is missing — no application without the B1 certificate.", uk: "Бракує німецької B1 — без сертифіката заяву не подаси.", ar: "الألمانية B1 مفقودة — لا طلب بدون شهادة B1.", tr: "Almanca B1 eksik — B1 sertifikası olmadan başvuru olmaz.", ru: "Не хватает немецкого B1 — без сертификата заявление не подать." }, lang)}</li>}
              {incomeNum > 0 && !livelihoodOk && <li>{S({ de: "Einkommen reicht nicht: Du brauchst ungefähr mehr als dein Bedarf (siehe unten).", en: "Income is not enough: you need roughly more than your household need (see below).", uk: "Доходу замало: потрібно приблизно більше за потреби домогосподарства (див. нижче).", ar: "الدخل غير كافٍ: تحتاج تقريباً أكثر من احتياج أسرتك (انظر أدناه).", tr: "Gelir yetmiyor: Hane ihtiyacından kabaca daha fazlası gerekiyor (aşağıya bak).", ru: "Дохода мало: нужно примерно больше, чем потребности домохозяйства (см. ниже)." }, lang)}</li>}
              {buergergeld === true && <li>{S({ de: "Bürgergeld blockiert den Antrag in der Regel – der Lebensunterhalt muss gesichert sein.", en: "Bürgergeld usually blocks the application — your livelihood must be secure.", uk: "Bürgergeld зазвичай блокує заяву — засоби до існування мають бути забезпечені.", ar: "Bürgergeld يمنع الطلب عادةً — يجب أن يكون معيشتك مؤمّنة.", tr: "Bürgergeld başvuruyu genellikle engeller — geçimin güvence altında olmalı.", ru: "Bürgergeld обычно блокирует заявление — средства к существованию должны быть обеспечены." }, lang)}</li>}
              {convictions === true && <li>{S({ de: "Verurteilungen / Verfahren: Sprich mit der Behörde, bevor du den Antrag stellst.", en: "Convictions / proceedings: talk to the authority before you apply.", uk: "Судимості / справи: поговоріть з органом перед подачею заяви.", ar: "الإدانات / الإجراءات: تحدث مع الجهة قبل التقديم.", tr: "Mahkûmiyet / dava: Başvurmadan önce yetkili makamla konuş.", ru: "Судимости / дела: поговорите с органом перед подачей заявления." }, lang)}</li>}
              {verdict === "green" && <li>{S({ de: "Alles passt: Wartezeit vorbei, B1 da, Einkommen reicht. Sammle jetzt deine Dokumente (unten).", en: "Everything fits: waiting time done, B1 done, income enough. Now collect your documents (below).", uk: "Усе підходить: термін минув, B1 є, доходу вистачає. Тепер зберіть документи (нижче).", ar: "كل شيء مناسب: انتهت فترة الانتظار، وB1 موجود، والدخل كافٍ. اجمع مستنداتك الآن (أدناه).", tr: "Her şey uygun: Bekleme süresi doldu, B1 var, gelir yetiyor. Şimdi belgelerini topla (aşağıda).", ru: "Всё подходит: срок прошёл, B1 есть, дохода хватает. Теперь соберите документы (ниже)." }, lang)}</li>}
            </ul>
            <button type="button" onClick={copyVerdict} className="mt-4 rounded-xl bg-[var(--text)] px-5 py-3 font-bold text-[var(--bg)]">📋 {S({ de: "Mein Ergebnis kopieren", en: "Copy my result", uk: "Скопіювати мій результат", ar: "نسخ نتيجتي", tr: "Sonucumu kopyala", ru: "Скопировать мой результат" }, lang)}</button>
            {copied && <p className="mt-2 text-sm font-semibold">✓ {S({ de: "Kopiert – überall einfügen.", en: "Copied — paste it anywhere.", uk: "Скопійовано — вставте будь-де.", ar: "تم النسخ — الصقه في أي مكان.", tr: "Kopyalandı — her yere yapıştır.", ru: "Скопировано — вставьте куда угодно." }, lang)}</p>}
          </div>

          <div className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="font-extrabold">{S({ de: "Lebensunterhalt-Rechner (grobe Orientierung)", en: "Livelihood calculator (rough guide)", uk: "Калькулятор засобів до існування (приблизно)", ar: "حاسبة المعيشة (دليل تقريبي)", tr: "Geçim hesaplayıcı (yaklaşık rehber)", ru: "Калькулятор средств к существованию (примерно)" }, lang)}</h3>
            <p className="mt-2 text-sm leading-relaxed">
              {S({ de: "Dein Bedarf (Regelsatz 563 € im Jahr 2026 + Miete):", en: "Your household need (standard rate €563 in 2026 + rent):", uk: "Потреби вашого домогосподарства (стандартна ставка 563 € у 2026 + оренда):", ar: "احتياج أسرتك (المعدل القياسي 563 € في 2026 + الإيجار):", tr: "Hane ihtiyacın (2026 standart tutarı 563 € + kira):", ru: "Потребности вашего домохозяйства (стандартная ставка 563 € в 2026 + аренда):" }, lang)}{" "}
              <strong>{eur(need)}</strong>
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              {S({ de: "Dein Nettoeinkommen:", en: "Your net income:", uk: "Ваш чистий дохід:", ar: "صافي دخلك:", tr: "Net gelirin:", ru: "Ваш чистый доход:" }, lang)}{" "}
              <strong>{incomeNum ? eur(incomeNum) : "—"}</strong>
              {incomeNum > 0 && (livelihoodOk
                ? ` ${S({ de: "✓ reicht (plus", en: "✓ enough (plus", uk: "✓ вистачає (плюс", ar: "✓ كافٍ (زائد", tr: "✓ yetiyor (artı", ru: "✓ хватает (плюс" }, lang)} ${eur(incomeNum - need)})`
                : ` ${S({ de: "✗ fehlt", en: "✗ short by", uk: "✗ бракує", ar: "✗ ينقص", tr: "✗ eksik", ru: "✗ не хватает" }, lang)} ${eur(need - incomeNum)})`)}
            </p>
            <p className="mt-2 text-xs text-[var(--dim)]">{S({ de: "Vereinfachte Rechnung: 563 € Regelsatz für die erste Person, + 400 € je weitere Person, + Miete. Die Behörde rechnet genauer – das ist nur eine Orientierung.", en: "Simplified maths: €563 standard rate for the first person, + €400 per extra person, + rent. The authority calculates precisely — this is only a guide.", uk: "Спрощений розрахунок: 563 € стандартної ставки за першу особу, + 400 € за кожну додаткову, + оренда. Орган рахує точніше — це лише орієнтир.", ar: "حساب مبسّط: 563 € للمعدل القياسي للشخص الأول، + 400 € لكل شخص إضافي، + الإيجار. الجهة تحسب بدقة أكبر — هذا دليل فقط.", tr: "Basitleştirilmiş hesap: İlk kişi için 563 € standart tutar, + her ek kişi için 400 €, + kira. Yetkili makam daha hassas hesaplar — bu yalnızca bir rehber.", ru: "Упрощённый расчёт: 563 € стандартной ставки за первого человека, + 400 € за каждого дополнительного, + аренда. Орган считает точнее — это лишь ориентир." }, lang)}</p>
          </div>

          <div className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h3 className="font-extrabold">{S({ de: "Deine Dokumenten-Checkliste", en: "Your document checklist", uk: "Ваш список документів", ar: "قائمة مستنداتك", tr: "Belge kontrol listen", ru: "Ваш список документов" }, lang)} · {docsDone}/{DOCS.length}</h3>
            <ul className="mt-3 space-y-2">
              {DOCS.map((d) => (
                <li key={d.key}>
                  <button type="button" aria-pressed={!!done[d.key]} onClick={() => toggleDoc(d.key)}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left ${done[d.key] ? "border-[var(--green)] bg-[var(--green-bg)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
                    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold">{done[d.key] ? "✓" : "○"}</span>
                    <span>{S(d.label, lang)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
              {S({ de: "Gebühr: 255 € pro Erwachsenem, 51 € pro Kind unter 16 Jahren. Antrag stellen bei der Einbürgerungsbehörde deiner Stadt (Stadtverwaltung) oder deines Landkreises (Landratsamt).", en: "Fee: €255 per adult, €51 per child under 16. Apply at your city's citizenship authority (Stadtverwaltung) or district office (Landratsamt).", uk: "Збір: 255 € за дорослого, 51 € за дитину до 16 років. Подавати до органу з питань громадянства вашого міста (Stadtverwaltung) або району (Landratsamt).", ar: "الرسوم: 255 € لكل بالغ، 51 € لكل طفل دون 16 عاماً. قدّم لدى سلطة التجنس في مدينتك (Stadtverwaltung) أو مقاطعتك (Landratsamt).", tr: "Ücret: Yetişkin başına 255 €, 16 yaş altı çocuk başına 51 €. Başvurunu şehrinin vatandaşlık dairesine (Stadtverwaltung) veya ilçe ofisine (Landratsamt) yap.", ru: "Сбор: 255 € за взрослого, 51 € за ребёнка до 16 лет. Подавать в орган по гражданству вашего города (Stadtverwaltung) или района (Landratsamt)." }, lang)}
            </p>
          </div>
        </div>
      )}
      <p className="mt-6 text-xs leading-relaxed text-[var(--dim)]">{S({ de: "Orientierungshilfe, keine Rechtsberatung – die Behörde entscheidet. Regeln ändern sich: Regelsatz 563 € gilt für 2026, jedes Jahr neu prüfen.", en: "Guide, not legal advice — the authority decides. Rules change: the €563 standard rate is for 2026; re-check it every year.", uk: "Орієнтир, а не юридична консультація — вирішує орган. Правила змінюються: ставка 563 € — на 2026 рік; перевіряйте щороку.", ar: "دليل وليس استشارة قانونية — الجهة هي من تقرر. القواعد تتغير: معدل 563 € لعام 2026؛ أعد التحقق كل عام.", tr: "Rehber, hukuki danışmanlık değil — kararı yetkili makam verir. Kurallar değişir: 563 € tutarı 2026 içindir; her yıl yeniden kontrol et.", ru: "Ориентир, а не юридическая консультация — решает орган. Правила меняются: ставка 563 € — на 2026 год; проверяйте каждый год." }, lang)}</p>
    </div>
  );
}
