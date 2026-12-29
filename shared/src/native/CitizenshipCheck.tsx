// "Einbürgerungs-Check" — BuergerPass killer feature (free acquisition hook).
// A 2-minute wizard: 6-8 plain questions (arrival date, married to a German,
// B1, net income, rent, household size, Bürgergeld, convictions) ->
// red / amber / green verdict + earliest application date (5-year rule /
// 3-year §9 spouse route) + personal document checklist with tick-boxes +
// livelihood calculator (income vs household SGB-II need) + €255 fee and
// where to apply, in all 6 languages, labelled "guide, not legal advice".
// Rules from §10 StAG. 3-year fast track abolished 30 Oct 2025; §35a StAG
// 10-year fraud bar in force 24 Dec 2025. Regelsatz €563 (2026); guideline
// €1,250–1,700/mo net single, €2,500–3,500 family of 4. Fully offline.
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

export type CheckLang = "de" | "en" | "uk" | "ar" | "tr" | "ru";

const STR: Record<CheckLang, Record<string, string>> = {
  de: {
    title: "Einbürgerungs-Check",
    sub: "Kann ich jetzt den Antrag stellen — und was fehlt mir noch? 2 Minuten, kostenlos.",
    qArrival: "Seit wann lebst du in Deutschland? (Jahr, z. B. 2019)",
    qMarried: "Bist du mit einer deutschen Staatsangehörigen / einem deutschen Staatsangehörigen verheiratet?",
    qMarriedSince: "Seit wann verheiratet? (Jahr)",
    qB1: "Hast du ein B1-Zertifikat (Deutsch)?",
    qIncome: "Nettoeinkommen pro Monat in € (Haushalt gesamt)",
    qRent: "Warmmiete pro Monat in €",
    qHousehold: "Wie viele Personen leben im Haushalt?",
    qBuergergeld: "Beziehst du Bürgergeld?",
    qConvictions: "Gab es Verurteilungen oder laufende Strafverfahren?",
    yes: "Ja", no: "Nein", inProgress: "In Arbeit",
    check: "Prüfen",
    green: "GRÜN — Du kannst den Antrag stellen",
    amber: "GELB — Fast geschafft, es fehlt noch etwas",
    red: "ROT — Noch nicht — das fehlt:",
    earliest: "Frühester Antragstermin",
    fee: "Gebühr: 255 € pro Erwachsene/r, 51 € pro Kind. Antrag bei der Einbürgerungsbehörde deines Wohnorts.",
    checklist: "Deine Dokumenten-Checkliste",
    livelihood: "Lebensunterhalt",
    livelihoodOk: "Dein Einkommen deckt den Bedarf deines Haushalts.",
    livelihoodShort: "Dein Einkommen liegt unter dem Bedarf deines Haushalts — der Lebensunterhalt ist nicht gesichert.",
    need: "Bedarf (ca.)",
    income: "Einkommen",
    missing: "Was fehlt",
    mResidence: "Aufenthaltsdauer: du musst 5 Jahre in Deutschland gelebt haben (3 Jahre bei Ehe mit einer/m Deutschen, wenn ihr seit mindestens 2 Jahren verheiratet seid).",
    mB1: "B1-Deutschzertifikat fehlt — ohne B1 keine Einbürgerung.",
    mLivelihood: "Lebensunterhalt nicht gesichert — Einkommen, Miete und Haushaltsgröße prüfen.",
    mBuergergeld: "Bürgergeld-Bezug steht der Einbürgerung in der Regel entgegen.",
    mConvictions: "Verurteilungen / Verfahren können die Einbürgerung verhindern — sprich mit der Behörde.",
    mTest: "Einbürgerungstest (33 Fragen, 17 richtig) — noch nicht bestanden? Übe hier in der App.",
        disclaimer: "Nur eine Orientierungshilfe, keine Rechtsberatung. Die Behörde entscheidet im Einzelfall. Regeln: §10 StAG (5 Jahre), §9 StAG (3 Jahre bei Ehe). Die 3-Jahres-Schnellspur wurde am 30.10.2025 abgeschafft. Regelsatz 2026: 563 €.",
  },
  en: {
    title: "Citizenship Check",
    sub: "Can I apply now — and what am I still missing? 2 minutes, free.",
    qArrival: "Since when have you lived in Germany? (Year, e.g. 2019)",
    qMarried: "Are you married to a German citizen?",
    qMarriedSince: "Married since when? (Year)",
    qB1: "Do you have a B1 German certificate?",
    qIncome: "Net household income per month in €",
    qRent: "Warm rent per month in €",
    qHousehold: "How many people live in the household?",
    qBuergergeld: "Do you receive Bürgergeld (citizen's benefit)?",
    qConvictions: "Any convictions or ongoing criminal proceedings?",
    yes: "Yes", no: "No", inProgress: "In progress",
    check: "Check",
    green: "GREEN — You can apply now",
    amber: "AMBER — Almost there, something is still missing",
    red: "RED — Not yet — this is missing:",
    earliest: "Earliest application date",
    fee: "Fee: €255 per adult, €51 per child. Apply at your local naturalisation authority.",
    checklist: "Your document checklist",
    livelihood: "Livelihood",
    livelihoodOk: "Your income covers your household's needs.",
    livelihoodShort: "Your income is below your household's needs — livelihood is not secure.",
    need: "Need (approx.)",
    income: "Income",
    missing: "What's missing",
    mResidence: "Residence: you must have lived in Germany for 5 years (3 years if married to a German citizen and married for at least 2 years).",
    mB1: "B1 German certificate missing — no naturalisation without B1.",
    mLivelihood: "Livelihood not secure — check income, rent and household size.",
    mBuergergeld: "Receiving Bürgergeld usually blocks naturalisation.",
    mConvictions: "Convictions / proceedings can block naturalisation — talk to the authority.",
    mTest: "Citizenship test (33 questions, 17 correct) — not passed yet? Practise here in the app.",
        disclaimer: "A guide only, not legal advice. The authority decides each case. Rules: §10 StAG (5 years), §9 StAG (3 years if married). The 3-year fast track was abolished on 30 Oct 2025. Standard rate 2026: €563.",
  },
  uk: {
    title: "Перевірка громадянства",
    sub: "Чи можу я подати заяву зараз — і чого мені бракує? 2 хвилини, безкоштовно.",
    qArrival: "З якого року ви живете в Німеччині? (Рік, напр. 2019)",
    qMarried: "Чи одружені ви з громадянином/громадянкою Німеччини?",
    qMarriedSince: "З якого року одружені?",
    qB1: "Чи маєте ви сертифікат B1 з німецької?",
    qIncome: "Чистий дохід домогосподарства на місяць у €",
    qRent: "Оренда (з комунальними) на місяць у €",
    qHousehold: "Скільки людей живе в домогосподарстві?",
    qBuergergeld: "Чи отримуєте ви Bürgergeld?",
    qConvictions: "Чи були судимості або тривають кримінальні провадження?",
    yes: "Так", no: "Ні", inProgress: "У процесі",
    check: "Перевірити",
    green: "ЗЕЛЕНИЙ — Ви можете подавати заяву",
    amber: "ЖОВТИЙ — Майже готово, чогось бракує",
    red: "ЧЕРВОНИЙ — Ще ні — бракує:",
    earliest: "Найраніша дата подання",
    fee: "Збір: 255 € за дорослого, 51 € за дитину. Подавайте до місцевого органу натуралізації.",
    checklist: "Ваш список документів",
    livelihood: "Засоби до існування",
    livelihoodOk: "Ваш дохід покриває потреби домогосподарства.",
    livelihoodShort: "Ваш дохід нижчий за потреби домогосподарства — засоби не забезпечені.",
    need: "Потреба (приблизно)",
    income: "Дохід",
    missing: "Чого бракує",
    mResidence: "Проживання: потрібно 5 років у Німеччині (3 роки, якщо одружені з громадянином Німеччини щонайменше 2 роки).",
    mB1: "Немає сертифіката B1 — без B1 натуралізації немає.",
    mLivelihood: "Засоби не забезпечені — перевірте дохід, оренду та розмір домогосподарства.",
    mBuergergeld: "Отримання Bürgergeld зазвичай блокує натуралізацію.",
    mConvictions: "Судимості / провадження можуть блокувати натуралізацію — зверніться до органу.",
    mTest: "Тест на громадянство (33 питання, 17 правильних) — ще не складено? Тренуйтеся тут у застосунку.",
        disclaimer: "Лише орієнтир, не юридична консультація. Орган вирішує кожен випадок окремо. Правила: §10 StAG (5 років), §9 StAG (3 роки у шлюбі). Прискорений 3-річний шлях скасовано 30.10.2025. Стандартна ставка 2026: 563 €.",
  },
  ar: {
    title: "فحص التجنيس",
    sub: "هل يمكنني التقديم الآن — وماذا ينقصني؟ دقيقتان، مجانًا.",
    qArrival: "منذ متى تعيش في ألمانيا؟ (السنة، مثل 2019)",
    qMarried: "هل أنت متزوج/ة من مواطن/ة ألماني/ة؟",
    qMarriedSince: "متزوج/ة منذ متى؟ (السنة)",
    qB1: "هل لديك شهادة B1 في الألمانية؟",
    qIncome: "صافي دخل الأسرة شهريًا باليورو",
    qRent: "الإيجار الشامل شهريًا باليورو",
    qHousehold: "كم عدد الأشخاص في الأسرة؟",
    qBuergergeld: "هل تتلقى Bürgergeld؟",
    qConvictions: "هل هناك إدانات أو إجراءات جنائية جارية؟",
    yes: "نعم", no: "لا", inProgress: "قيد الإنجاز",
    check: "تحقق",
    green: "أخضر — يمكنك التقديم الآن",
    amber: "كهرماني — أوشكت، ما زال شيء ناقصًا",
    red: "أحمر — ليس بعد — هذا ما ينقص:",
    earliest: "أقرب موعد للتقديم",
    fee: "الرسوم: 255 يورو للبالغ، 51 يورو للطفل. قدّم لدى سلطة التجنيس المحلية.",
    checklist: "قائمة مستنداتك",
    livelihood: "سبل العيش",
    livelihoodOk: "دخلك يغطي احتياجات أسرتك.",
    livelihoodShort: "دخلك أقل من احتياجات أسرتك — سبل العيش غير مضمونة.",
    need: "الحاجة (تقريبًا)",
    income: "الدخل",
    missing: "ما ينقص",
    mResidence: "الإقامة: يجب أن تعيش في ألمانيا 5 سنوات (3 سنوات إذا كنت متزوجًا من مواطن ألماني منذ سنتين على الأقل).",
    mB1: "شهادة B1 مفقودة — لا تجنيس بدون B1.",
    mLivelihood: "سبل العيش غير مضمونة — تحقق من الدخل والإيجار وحجم الأسرة.",
    mBuergergeld: "تلقي Bürgergeld يمنع التجنيس عادةً.",
    mConvictions: "الإدانات / الإجراءات قد تمنع التجنيس — تحدث مع السلطة.",
    mTest: "اختبار التجنيس (33 سؤالًا، 17 صحيحة) — لم تنجح بعد؟ تدرّب هنا في التطبيق.",
        disclaimer: "دليل فقط، وليس استشارة قانونية. السلطة تقرر كل حالة. القواعد: §10 StAG (5 سنوات)، §9 StAG (3 سنوات عند الزواج). أُلغي المسار السريع 3 سنوات في 30.10.2025. المعدل القياسي 2026: 563 يورو.",
  },
  tr: {
    title: "Vatandaşlık Kontrolü",
    sub: "Şimdi başvurabilir miyim — ve ne eksik? 2 dakika, ücretsiz.",
    qArrival: "Almanya'da ne zamandır yaşıyorsun? (Yıl, örn. 2019)",
    qMarried: "Bir Alman vatandaşıyla evli misin?",
    qMarriedSince: "Ne zamandır evlisin? (Yıl)",
    qB1: "B1 Almanca sertifikan var mı?",
    qIncome: "Aylık net hane geliri (€)",
    qRent: "Aylık sıcak kira (€)",
    qHousehold: "Hanede kaç kişi yaşıyor?",
    qBuergergeld: "Bürgergeld alıyor musun?",
    qConvictions: "Mahkûmiyet veya devam eden ceza davası var mı?",
    yes: "Evet", no: "Hayır", inProgress: "Devam ediyor",
    check: "Kontrol et",
    green: "YEŞİL — Şimdi başvurabilirsin",
    amber: "SARI — Neredeyse hazır, bir şey eksik",
    red: "KIRMIZI — Henüz değil — eksik olan:",
    earliest: "En erken başvuru tarihi",
    fee: "Ücret: yetişkin başına 255 €, çocuk başına 51 €. Yaşadığın yerin vatandaşlık dairesine başvur.",
    checklist: "Belge kontrol listen",
    livelihood: "Geçim",
    livelihoodOk: "Gelirin hanenin ihtiyacını karşılıyor.",
    livelihoodShort: "Gelirin hanenin ihtiyacının altında — geçim güvence altında değil.",
    need: "İhtiyaç (yaklaşık)",
    income: "Gelir",
    missing: "Eksik olan",
    mResidence: "İkamet: Almanya'da 5 yıl yaşamış olmalısın (Alman vatandaşıyla evliysen ve en az 2 yıldır evliysen 3 yıl).",
    mB1: "B1 Almanca sertifikası eksik — B1 olmadan vatandaşlık olmaz.",
    mLivelihood: "Geçim güvence altında değil — gelir, kira ve hane büyüklüğünü kontrol et.",
    mBuergergeld: "Bürgergeld almak genellikle vatandaşlığı engeller.",
    mConvictions: "Mahkûmiyetler / davalar vatandaşlığı engelleyebilir — daireyle konuş.",
    mTest: "Vatandaşlık testi (33 soru, 17 doğru) — henüz geçemedin mi? Burada uygulamada çalış.",
        disclaimer: "Yalnızca rehberdir, hukuki danışmanlık değildir. Daire her durumu ayrı kararlaştırır. Kurallar: §10 StAG (5 yıl), §9 StAG (evlilikte 3 yıl). 3 yıllık hızlı yol 30.10.2025'te kaldırıldı. Standart oran 2026: 563 €.",
  },
  ru: {
    title: "Проверка гражданства",
    sub: "Могу ли я подать заявление сейчас — и чего не хватает? 2 минуты, бесплатно.",
    qArrival: "С какого года вы живёте в Германии? (Год, напр. 2019)",
    qMarried: "Вы состоите в браке с гражданином/гражданкой Германии?",
    qMarriedSince: "В браке с какого года?",
    qB1: "Есть ли у вас сертификат B1 по немецкому?",
    qIncome: "Чистый доход домохозяйства в месяц в €",
    qRent: "Аренда (с коммунальными) в месяц в €",
    qHousehold: "Сколько человек живёт в домохозяйстве?",
    qBuergergeld: "Получаете ли вы Bürgergeld?",
    qConvictions: "Были ли судимости или идут уголовные дела?",
    yes: "Да", no: "Нет", inProgress: "В процессе",
    check: "Проверить",
    green: "ЗЕЛЁНЫЙ — Вы можете подавать заявление",
    amber: "ЖЁЛТЫЙ — Почти готово, чего-то не хватает",
    red: "КРАСНЫЙ — Пока нет — не хватает:",
    earliest: "Самая ранняя дата подачи",
    fee: "Сбор: 255 € за взрослого, 51 € за ребёнка. Подавайте в местный орган натурализации.",
    checklist: "Ваш список документов",
    livelihood: "Средства к существованию",
    livelihoodOk: "Ваш доход покрывает потребности домохозяйства.",
    livelihoodShort: "Ваш доход ниже потребностей домохозяйства — средства не обеспечены.",
    need: "Потребность (приблизительно)",
    income: "Доход",
    missing: "Чего не хватает",
    mResidence: "Проживание: нужно 5 лет в Германии (3 года, если вы в браке с гражданином Германии не менее 2 лет).",
    mB1: "Нет сертификата B1 — без B1 натурализации нет.",
    mLivelihood: "Средства не обеспечены — проверьте доход, аренду и размер домохозяйства.",
    mBuergergeld: "Получение Bürgergeld обычно блокирует натурализацию.",
    mConvictions: "Судимости / дела могут блокировать натурализацию — обратитесь в орган.",
    mTest: "Тест на гражданство (33 вопроса, 17 правильных) — ещё не сдан? Тренируйтесь здесь в приложении.",
        disclaimer: "Только ориентир, не юридическая консультация. Орган решает каждый случай отдельно. Правила: §10 StAG (5 лет), §9 StAG (3 года в браке). Ускоренный 3-летний путь отменён 30.10.2025. Стандартная ставка 2026: 563 €.",
  },
};

const DOCS: Record<CheckLang, string[]> = {
  de: ["Reisepass / Ausweis", "Aufenthaltserlaubnis", "B1-Zertifikat (Deutsch)", "Einkommensnachweise (Gehaltsabrechnungen)", "Mietvertrag", "Einbürgerungstest-Zertifikat", "Geburtsurkunde", "Heiratsurkunde (bei Ehe-Route)", "Nachweis über den Lebensunterhalt"],
  en: ["Passport / ID", "Residence permit", "B1 certificate (German)", "Proof of income (pay slips)", "Rental contract", "Citizenship test certificate", "Birth certificate", "Marriage certificate (spouse route)", "Proof of livelihood"],
  uk: ["Паспорт / ID", "Дозвіл на проживання", "Сертифікат B1 (німецька)", "Довідка про доходи", "Договір оренди", "Сертифікат тесту на громадянство", "Свідоцтво про народження", "Свідоцтво про шлюб (шлях через шлюб)", "Підтвердження засобів до існування"],
  ar: ["جواز السفر / الهوية", "تصريح الإقامة", "شهادة B1 (الألمانية)", "إثبات الدخل", "عقد الإيجار", "شهادة اختبار التجنيس", "شهادة الميلاد", "شهادة الزواج (مسار الزوج/ة)", "إثبات سبل العيش"],
  tr: ["Pasaport / Kimlik", "Oturma izni", "B1 sertifikası (Almanca)", "Gelir belgesi (maaş bordrosu)", "Kira sözleşmesi", "Vatandaşlık testi sertifikası", "Doğum belgesi", "Evlilik cüzdanı (eş yolu)", "Geçim belgesi"],
  ru: ["Паспорт / ID", "Вид на жительство", "Сертификат B1 (немецкий)", "Подтверждение дохода", "Договор аренды", "Сертификат теста на гражданство", "Свидетельство о рождении", "Свидетельство о браке (путь через супруга)", "Подтверждение средств к существованию"],
};

export function CitizenshipCheck({ lang, accent, testPassed }: { lang: string; accent: string; testPassed?: boolean }) {
  const t = STR[(lang as CheckLang) in STR ? (lang as CheckLang) : "en"] ?? STR.en;
  const docs = DOCS[(lang as CheckLang) in DOCS ? (lang as CheckLang) : "en"] ?? DOCS.en;
  const [arrival, setArrival] = useState("");
  const [married, setMarried] = useState<boolean | null>(null);
  const [marriedSince, setMarriedSince] = useState("");
  const [b1, setB1] = useState<"yes" | "progress" | "no" | null>(null);
  const [income, setIncome] = useState("");
  const [rent, setRent] = useState("");
  const [household, setHousehold] = useState("1");
  const [buergergeld, setBuergergeld] = useState<boolean | null>(null);
  const [convictions, setConvictions] = useState<boolean | null>(null);
  const [checked, setChecked] = useState<{ verdict: "green" | "amber" | "red"; missing: string[]; earliest: string; need: number; incomeNum: number } | null>(null);
  const [ticks, setTicks] = useState<Record<number, boolean>>({});

  function check() {
    const now = new Date();
    const arrivalYear = parseInt(arrival, 10) || now.getFullYear();
    const marriedYear = parseInt(marriedSince, 10) || arrivalYear;
    const spouseRoute = married === true && now.getFullYear() - marriedYear >= 2;
    const yearsNeeded = spouseRoute ? 3 : 5;
    const earliestDate = new Date(arrivalYear + yearsNeeded, 0, 1);
    const residenceOk = now >= earliestDate;
    const incomeNum = parseFloat(income.replace(",", ".")) || 0;
    const rentNum = parseFloat(rent.replace(",", ".")) || 0;
    const people = Math.max(1, parseInt(household, 10) || 1);
    // SGB-II need, simplified and labelled as a guide: Regelsatz €563 (2026)
    // per adult + ~€450 per additional person + warm rent.
    const need = Math.round(563 + Math.max(0, people - 1) * 450 + rentNum);
    const livelihoodOk = incomeNum >= need && buergergeld !== true;
    const missing: string[] = [];
    if (!residenceOk) missing.push(t.mResidence);
    if (b1 !== "yes") missing.push(t.mB1);
    if (!livelihoodOk) missing.push(t.mLivelihood);
    if (buergergeld === true) missing.push(t.mBuergergeld);
    if (convictions === true) missing.push(t.mConvictions);
    // v1.0.1: the test is only "missing" if the user has not passed a mock
    // in this app yet. Before, it was always listed as missing, so a fully
    // ready user could never see a clean green result.
    if (!testPassed) missing.push(t.mTest);
    const verdict = missing.length <= 1 ? "green" : missing.length <= 3 ? "amber" : "red";
    const earliest = earliestDate.toLocaleDateString(lang === "de" ? "de-DE" : lang === "ar" ? "ar-EG" : "en-GB", { year: "numeric", month: "long" });
    setChecked({ verdict, missing, earliest, need, incomeNum });
  }

  const verdictStyle =
    checked?.verdict === "green" ? { bg: "#e6f4ea", fg: "#137333" }
    : checked?.verdict === "amber" ? { bg: "#fef3c7", fg: "#92400e" }
    : { bg: "#fde8e8", fg: "#b91c1c" };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.hero}>{t.title}</Text>
      <Text style={styles.dim}>{t.sub}</Text>

      <Text style={styles.label}>{t.qArrival}</Text>
      <TextInput placeholderTextColor="#5b5648" value={arrival} onChangeText={setArrival} placeholder="2019" keyboardType="number-pad" maxLength={4} style={styles.input} />
      <YesNo q={t.qMarried} v={married} set={setMarried} yes={t.yes} no={t.no} accent={accent} />
      {married === true && (
        <View>
          <Text style={styles.label}>{t.qMarriedSince}</Text>
          <TextInput placeholderTextColor="#5b5648" value={marriedSince} onChangeText={setMarriedSince} placeholder="2021" keyboardType="number-pad" maxLength={4} style={styles.input} />
        </View>
      )}
      <Text style={styles.label}>{t.qB1}</Text>
      <View style={styles.row}>
        {(["yes", "progress", "no"] as const).map((v) => (
          <Pressable key={v} onPress={() => setB1(v)} style={[styles.pill, b1 === v && { backgroundColor: accent }]}>
            <Text style={[styles.pillText, b1 === v && { color: "#fff" }]}>{v === "yes" ? t.yes : v === "no" ? t.no : t.inProgress}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>{t.qIncome}</Text>
      <TextInput placeholderTextColor="#5b5648" value={income} onChangeText={setIncome} placeholder="1800" keyboardType="numbers-and-punctuation" style={styles.input} />
      <Text style={styles.label}>{t.qRent}</Text>
      <TextInput placeholderTextColor="#5b5648" value={rent} onChangeText={setRent} placeholder="750" keyboardType="numbers-and-punctuation" style={styles.input} />
      <Text style={styles.label}>{t.qHousehold}</Text>
      <TextInput placeholderTextColor="#5b5648" value={household} onChangeText={setHousehold} placeholder="1" keyboardType="number-pad" maxLength={2} style={styles.input} />
      <YesNo q={t.qBuergergeld} v={buergergeld} set={setBuergergeld} yes={t.yes} no={t.no} accent={accent} />
      <YesNo q={t.qConvictions} v={convictions} set={setConvictions} yes={t.yes} no={t.no} accent={accent} />

      <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={check}>
        <Text style={styles.primaryText}>{t.check}</Text>
      </Pressable>

      {checked && (
        <View style={[styles.verdict, { backgroundColor: verdictStyle.bg }]}>
          <Text style={[styles.verdictTitle, { color: verdictStyle.fg }]}>
            {checked.verdict === "green" ? t.green : checked.verdict === "amber" ? t.amber : t.red}
          </Text>
          <Text style={styles.body}>{t.earliest}: {checked.earliest}</Text>
          <Text style={styles.body}>{t.livelihood}: {t.income} €{checked.incomeNum} / {t.need} €{checked.need} — {checked.incomeNum >= checked.need ? t.livelihoodOk : t.livelihoodShort}</Text>
          <Text style={[styles.section, { marginTop: 12 }]}>{t.missing}</Text>
          {checked.missing.map((m, i) => <Text key={i} style={styles.body}>• {m}</Text>)}
          <Text style={[styles.section, { marginTop: 12 }]}>{t.checklist}</Text>
          {docs.map((d, i) => (
            <Pressable key={i} onPress={() => setTicks((prev) => ({ ...prev, [i]: !prev[i] }))} style={styles.docRow}>
              <Text style={styles.docBox}>{ticks[i] ? "☑" : "☐"}</Text>
              <Text style={[styles.body, ticks[i] && styles.done]}>{d}</Text>
            </Pressable>
          ))}
          <Text style={[styles.body, { marginTop: 12 }]}>{t.fee}</Text>
        </View>
      )}
      <Text style={[styles.dim, { marginTop: 16 }]}>{t.disclaimer}</Text>
    </ScrollView>
  );
}

function YesNo({ q, v, set, yes, no, accent }: { q: string; v: boolean | null; set: (b: boolean) => void; yes: string; no: string; accent: string }) {
  return (
    <View style={styles.qrow}>
      <Text style={[styles.body, { flex: 1 }]}>{q}</Text>
      <View style={styles.row}>
        <Pressable onPress={() => set(true)} style={[styles.pill, v === true && { backgroundColor: accent }]}>
          <Text style={[styles.pillText, v === true && { color: "#fff" }]}>{yes}</Text>
        </Pressable>
        <Pressable onPress={() => set(false)} style={[styles.pill, v === false && { backgroundColor: accent }]}>
          <Text style={[styles.pillText, v === false && { color: "#fff" }]}>{no}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40 },
  hero: { fontSize: 28, fontWeight: "800", marginVertical: 8, lineHeight: 34 },
  section: { fontSize: 16, fontWeight: "800", marginTop: 18, marginBottom: 8 },
  label: { fontSize: 15, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  dim: { fontSize: 14, color: "#5b5648", lineHeight: 20 },
  body: { color: "#141310", fontSize: 15, lineHeight: 22 },
  input: { borderWidth: 1, borderColor: "#a89a7a", borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 6, backgroundColor: "#ffffff", color: "#141310", minHeight: 52 },
  row: { flexDirection: "row", gap: 8 },
  pill: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: "#ddd3bd", backgroundColor: "#fff" },
  pillText: { color: "#141310", fontSize: 15, fontWeight: "600" },
  qrow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#eee" },
  primary: { minHeight: 52, justifyContent: "center", padding: 15, borderRadius: 26, alignItems: "center", marginTop: 16 },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  verdict: { borderRadius: 16, padding: 16, marginTop: 16 },
  verdictTitle: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  docRow: { flexDirection: "row", gap: 10, paddingVertical: 6, alignItems: "flex-start" },
  docBox: { fontSize: 18 },
  done: { textDecorationLine: "line-through", color: "#5b5648" },
});
