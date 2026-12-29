// Test-day guide strings (G19/G20/G21), 6 languages, own plain wording.
// Facts checked 29 Dec 2026 against the official BAMF page
// "Einbürgerung in Deutschland" (page dated 28.12.2026):
// marking tests up to exam date 27.10.2026, fee 25 EUR, photo ID,
// centre lists per Bundesland under Downloads on that page.
// Keep website/src/guide.ts and shared/src/guide.ts identical.
export type GuideLang = "de" | "en" | "uk" | "ar" | "tr" | "ru";
export const BAMF_PAGE_URL =
  "https://www.bamf.de/DE/Themen/Integration/ZugewanderteTeilnehmende/Einbuergerung/einbuergerung.html";
export const BAMF_MARKING_UP_TO = "2026-10-27";
export const BAMF_CHECKED_ON = "29.12.2026";

export interface GuideStrings {
  mockLinesTitle: string;
  line15: string;
  line17: string;
  line15Reached: string;
  line17Reached: string;
  lineNotReached: string;
  readinessTarget: string;
  resultTitle: string;
  resultIntro: string;
  resultDateLabel: string;
  resultMarkingNow: string;
  resultReached: string;
  resultNotYet: string;
  resultWindow: string;
  resultPost: string;
  resultChase: string;
  resultAddress: string;
  resultLost: string;
  resultSource: string;
  centreTitle: string;
  centreIntro: string;
  centreState: string;
  centrePlz: string;
  centreSteps: string[];
  centreFee: string;
  centreBring: string;
  centreNoLive: string;
  centreOpenBamf: string;
  centreSource: string;
}

export const GUIDE: Record<GuideLang, GuideStrings> = {
  de: {
    mockLinesTitle: "Zwei Bestehenslinien",
    line15: "15 von 33 — „Leben in Deutschland“ (Orientierungskurs)",
    line17: "17 von 33 — Einbürgerung",
    line15Reached: "Linie 15 erreicht ✓",
    line17Reached: "Linie 17 erreicht ✓",
    lineNotReached: "noch nicht erreicht",
    readinessTarget: "Bereitschafts-Ziel: sicher über 17 — übe, bis du in Mocks regelmäßig 20+ schaffst. 15–16 reicht nicht für die Einbürgerung.",
    resultTitle: "Wann kommt mein Ergebnis?",
    resultIntro: "Das Testzentrum korrigiert nicht. Das BAMF wertet aus und schickt dir die Bescheinigung mit der Post. Es gibt kein Ergebnis online und keine feste Wartezeit.",
    resultDateLabel: "Dein Prüfungstag",
    resultMarkingNow: "Stand BAMF: Tests bis Prüfungsdatum 27.10.2026 werden gerade ausgewertet (geprüft 29.12.2026). Das sind etwa 8 Wochen Wartezeit plus Postweg.",
    resultReached: "Dein Prüfungstag ist schon erreicht: Dein Test wird gerade ausgewertet oder ist fertig. Die Bescheinigung sollte in den nächsten 1–2 Wochen per Post kommen.",
    resultNotYet: "Dein Prüfungstag ist noch nicht erreicht. Rechne ehrlich mit etwa 8–11 Wochen ab Prüfungstag, plus ein paar Tage Post.",
    resultWindow: "Geschätztes Fenster für deine Bescheinigung",
    resultPost: "Die Bescheinigung zeigt deine Punkte. Ab 17 von 33 hast du für die Einbürgerung bestanden. Hebe den Brief gut auf.",
    resultChase: "Noch nichts nach 12 Wochen? Frage zuerst bei deinem Testzentrum nach. Es weiß, welche BAMF-Regionalstelle deinen Test hat. Danach hilft der BAMF-Bürgerservice.",
    resultAddress: "Umgezogen? Sage dem Testzentrum und dem BAMF sofort deine neue Adresse — der Brief geht an die alte Adresse, wenn du nichts sagst.",
    resultLost: "Brief verloren? Eine Ersatzbescheinigung gibt es nur, wenn du den Verlust schriftlich erklärst (oder das Original zurückgibst). Frage dein Testzentrum, welche Regionalstelle zuständig ist.",
    resultSource: "Quelle: BAMF-Seite „Einbürgerung in Deutschland“, geprüft 29.12.2026. Schätzung, keine Garantie — die Wartezeit kann länger oder kürzer sein.",
    centreTitle: "Testzentrum finden",
    centreIntro: "Du meldest dich direkt bei einer BAMF-Prüfstelle an (meist Volkshochschule). Die offizielle Liste für dein Bundesland steht auf der BAMF-Seite unter „Downloads“.",
    centreState: "Dein Bundesland",
    centrePlz: "Deine Postleitzahl (optional, nur zum Suchen in der Liste)",
    centreSteps: [
      "Öffne die offizielle BAMF-Liste für dein Bundesland (Link unten).",
      "Suche in der Liste nach deiner Stadt oder Postleitzahl. Auch kleinere Orte in der Nähe können schneller Termine haben als Großstädte.",
      "Rufe das Testzentrum an oder schreibe eine E-Mail: Frage nach dem nächsten Termin und wie du dich anmeldest.",
      "Melde dich beim Testzentrum an und bezahle die Gebühr. Du bekommst deinen Prüfungstermin vom Testzentrum.",
      "Unsicher? Deine Einbürgerungsbehörde berät dich auch über Prüfstellen in deiner Nähe.",
    ],
    centreFee: "Gebühr: 25 € pro Versuch — überall gleich. Wiederholung ist möglich, kostet wieder 25 €.",
    centreBring: "Am Prüfungstag mitbringen: gültiges Ausweisdokument mit Lichtbild. Ohne Foto-Ausweis keine Teilnahme.",
    centreNoLive: "Ehrlich: Wir zeigen keine Live-Termine an — freie Plätze kennt nur das Testzentrum selbst. Frage dort direkt nach.",
    centreOpenBamf: "Offizielle BAMF-Liste öffnen ↗",
    centreSource: "Quelle: BAMF-Seite „Einbürgerung in Deutschland“, geprüft 29.12.2026.",
  },
  en: {
    mockLinesTitle: "Two pass lines",
    line15: "15 of 33 — “Leben in Deutschland” (orientation course)",
    line17: "17 of 33 — citizenship",
    line15Reached: "Line 15 reached ✓",
    line17Reached: "Line 17 reached ✓",
    lineNotReached: "not reached yet",
    readinessTarget: "Readiness target: safely above 17 — practise until you regularly score 20+ on mocks. 15–16 is not enough for citizenship.",
    resultTitle: "When will my result come?",
    resultIntro: "The test centre does not mark your test. BAMF marks it and posts you the certificate. There is no result online and no fixed waiting time.",
    resultDateLabel: "Your test day",
    resultMarkingNow: "BAMF status: tests up to exam date 27 Oct 2026 are being marked now (checked 29 Dec 2026). That is about 8 weeks of waiting, plus post.",
    resultReached: "Your test day has already been reached: your test is being marked now or is done. The certificate should arrive by post within the next 1–2 weeks.",
    resultNotYet: "Your test day has not been reached yet. Honestly expect about 8–11 weeks from your test day, plus a few days for post.",
    resultWindow: "Estimated window for your certificate",
    resultPost: "The certificate shows your score. 17 of 33 or more is a pass for citizenship. Keep the letter safe.",
    resultChase: "Nothing after 12 weeks? Ask your test centre first. It knows which BAMF regional office has your test. After that, BAMF citizen service can help.",
    resultAddress: "Moved house? Tell your test centre and BAMF your new address at once — otherwise the letter goes to your old address.",
    resultLost: "Lost the letter? A replacement certificate is only possible if you declare the loss in writing (or return the original). Ask your test centre which regional office is responsible.",
    resultSource: "Source: BAMF page “Einbürgerung in Deutschland”, checked 29 Dec 2026. An estimate, not a guarantee — waiting can be longer or shorter.",
    centreTitle: "Find a test centre",
    centreIntro: "You register directly with a BAMF test centre (usually a Volkshochschule). The official list for your Bundesland is on the BAMF page under “Downloads”.",
    centreState: "Your Bundesland",
    centrePlz: "Your postcode (optional, only for searching the list)",
    centreSteps: [
      "Open the official BAMF list for your Bundesland (link below).",
      "Search the list for your town or postcode. Smaller places nearby can have faster dates than big cities.",
      "Call or email the test centre: ask for the next date and how to register.",
      "Register with the test centre and pay the fee. The centre gives you your test date.",
      "Not sure? Your naturalisation authority also advises on test centres near you.",
    ],
    centreFee: "Fee: €25 per attempt — the same everywhere. You can retake; it costs €25 again.",
    centreBring: "Bring on test day: a valid photo ID. No photo ID, no test.",
    centreNoLive: "Honestly: we show no live dates — only the test centre itself knows its free places. Ask there directly.",
    centreOpenBamf: "Open the official BAMF list ↗",
    centreSource: "Source: BAMF page “Einbürgerung in Deutschland”, checked 29 Dec 2026.",
  },
  uk: {
    mockLinesTitle: "Дві межі складання",
    line15: "15 із 33 — «Leben in Deutschland» (орієнтаційний курс)",
    line17: "17 із 33 — громадянство",
    line15Reached: "Межу 15 досягнуто ✓",
    line17Reached: "Межу 17 досягнуто ✓",
    lineNotReached: "ще не досягнуто",
    readinessTarget: "Ціль готовності: впевнено вище 17 — тренуйтеся, доки регулярно не набиратимете 20+ у пробних. 15–16 для громадянства недостатньо.",
    resultTitle: "Коли прийде мій результат?",
    resultIntro: "Екзаменаційний центр тест не перевіряє. BAMF перевіряє і надсилає свідоцтво поштою. Результату онлайн немає, фіксованого часу очікування немає.",
    resultDateLabel: "День вашого тесту",
    resultMarkingNow: "Стан BAMF: зараз перевіряють тести до дати іспиту 27.10.2026 (перевірено 29.12.2026). Це близько 8 тижнів очікування плюс пошта.",
    resultReached: "День вашого тесту вже досягнуто: тест зараз перевіряють або вже перевірили. Свідоцтво має прийти поштою протягом 1–2 тижнів.",
    resultNotYet: "День вашого тесту ще не досягнуто. Чесно рахуйте близько 8–11 тижнів від дня тесту плюс кілька днів на пошту.",
    resultWindow: "Орієнтовне вікно для вашого свідоцтва",
    resultPost: "У свідоцтві ваші бали. Від 17 із 33 — складено для громадянства. Зберігайте лист.",
    resultChase: "Нічого після 12 тижнів? Спочатку спитайте свій екзаменаційний центр. Він знає, у якому регіональному відділі BAMF ваш тест. Потім допоможе служба BAMF для громадян.",
    resultAddress: "Переїхали? Одразу повідомте центру та BAMF нову адресу — інакше лист піде на стару.",
    resultLost: "Загубили лист? Заміна свідоцтва можлива лише, якщо ви письмово заявите про втрату (або повернете оригінал). Спитайте центр, який регіональний відділ відповідальний.",
    resultSource: "Джерело: сторінка BAMF «Einbürgerung in Deutschland», перевірено 29.12.2026. Це оцінка, не гарантія — очікування може бути довшим або коротшим.",
    centreTitle: "Знайти екзаменаційний центр",
    centreIntro: "Ви реєструєтеся безпосередньо в центрі BAMF (зазвичай Volkshochschule). Офіційний список для вашої землі — на сторінці BAMF у розділі «Downloads».",
    centreState: "Ваша земля",
    centrePlz: "Ваш поштовий індекс (необов'язково, лише для пошуку в списку)",
    centreSteps: [
      "Відкрийте офіційний список BAMF для вашої землі (посилання нижче).",
      "Знайдіть у списку своє місто або індекс. Менші містечка поруч можуть мати швидші дати, ніж великі міста.",
      "Зателефонуйте або напишіть центру: спитайте найближчу дату і як зареєструватися.",
      "Зареєструйтеся в центрі та сплатіть збір. Дату тесту дає центр.",
      "Не впевнені? Ваше відомство з питань громадянства також порадить центри поруч.",
    ],
    centreFee: "Збір: 25 € за спробу — всюди однаково. Можна перескладати, знову 25 €.",
    centreBring: "У день тесту візьміть: дійсний документ із фото. Без документа з фото — без тесту.",
    centreNoLive: "Чесно: ми не показуємо дати в реальному часі — вільні місця знає лише сам центр. Питайте безпосередньо там.",
    centreOpenBamf: "Відкрити офіційний список BAMF ↗",
    centreSource: "Джерело: сторінка BAMF «Einbürgerung in Deutschland», перевірено 29.12.2026.",
  },
  ar: {
    mockLinesTitle: "خطّا النجاح",
    line15: "15 من 33 — «Leben in Deutschland» (دورة التوجيه)",
    line17: "17 من 33 — الجنسية",
    line15Reached: "وصلت إلى خط 15 ✓",
    line17Reached: "وصلت إلى خط 17 ✓",
    lineNotReached: "لم تصل بعد",
    readinessTarget: "هدف الجاهزية: فوق 17 بأمان — تدرّب حتى تحصل بانتظام على 20+ في الامتحانات التجريبية. 15–16 لا يكفي للجنسية.",
    resultTitle: "متى تأتي نتيجتي؟",
    resultIntro: "مركز الاختبار لا يصحّح اختبارك. BAMF يصحّحه ويرسل لك الشهادة بالبريد. لا نتيجة عبر الإنترنت ولا مدة انتظار ثابتة.",
    resultDateLabel: "يوم اختبارك",
    resultMarkingNow: "حالة BAMF: تُصحَّح الآن الاختبارات حتى تاريخ الامتحان 27.10.2026 (تم التحقق 29.12.2026). أي حوالي 8 أسابيع انتظار زائد البريد.",
    resultReached: "يوم اختبارك تم الوصول إليه: اختبارك يُصحَّح الآن أو انتهى. يجب أن تصل الشهادة بالبريد خلال أسبوع إلى أسبوعين.",
    resultNotYet: "يوم اختبارك لم يتم الوصول إليه بعد. توقّع بصدق حوالي 8–11 أسبوعاً من يوم الاختبار، زائد بضعة أيام للبريد.",
    resultWindow: "النافذة التقديرية لشهادتك",
    resultPost: "الشهادة تُظهر نقاطك. 17 من 33 أو أكثر تعني النجاح للجنسية. احتفظ بالرسالة جيداً.",
    resultChase: "لا شيء بعد 12 أسبوعاً؟ اسأل مركز اختبارك أولاً. إنه يعرف أي مكتب إقليمي في BAMF لديه اختبارك. بعد ذلك تساعد خدمة المواطنين في BAMF.",
    resultAddress: "انتقلت من السكن؟ أخبر مركزك وBAMF بعنوانك الجديد فوراً — وإلا تذهب الرسالة إلى عنوانك القديم.",
    resultLost: "فقدت الرسالة؟ شهادة بديلة ممكنة فقط إذا أعلنت الفقدان كتابةً (أو أعدت الأصل). اسأل مركزك عن المكتب الإقليمي المسؤول.",
    resultSource: "المصدر: صفحة BAMF «Einbürgerung in Deutschland»، تم التحقق 29.12.2026. تقدير وليس ضماناً — الانتظار قد يكون أطول أو أقصر.",
    centreTitle: "ابحث عن مركز اختبار",
    centreIntro: "تسجّل مباشرة لدى مركز اختبار BAMF (عادة Volkshochschule). القائمة الرسمية لولايتك على صفحة BAMF تحت «Downloads».",
    centreState: "ولايتك",
    centrePlz: "رمزك البريدي (اختياري، فقط للبحث في القائمة)",
    centreSteps: [
      "افتح قائمة BAMF الرسمية لولايتك (الرابط أدناه).",
      "ابحث في القائمة عن مدينتك أو رمزك البريدي. الأماكن الصغيرة القريبة قد تكون مواعيدها أسرع من المدن الكبرى.",
      "اتصل بالمركز أو راسله: اسأل عن أقرب موعد وكيفية التسجيل.",
      "سجّل لدى المركز وادفع الرسوم. المركز يعطيك موعد اختبارك.",
      "غير متأكد؟ سلطة التجنيس لديك تنصحك أيضاً بمراكز قريبة منك.",
    ],
    centreFee: "الرسوم: 25 € لكل محاولة — نفسها في كل مكان. يمكن الإعادة وتكلّف 25 € مرة أخرى.",
    centreBring: "أحضر يوم الاختبار: بطاقة هوية صالحة بصورة. بدون هوية بصورة لا اختبار.",
    centreNoLive: "بصدق: لا نعرض مواعيد مباشرة — المركز نفسه فقط يعرف أماكنه الشاغرة. اسأل هناك مباشرة.",
    centreOpenBamf: "افتح قائمة BAMF الرسمية ↗",
    centreSource: "المصدر: صفحة BAMF «Einbürgerung in Deutschland»، تم التحقق 29.12.2026.",
  },
  tr: {
    mockLinesTitle: "İki geçme çizgisi",
    line15: "33'te 15 — „Leben in Deutschland“ (oryantasyon kursu)",
    line17: "33'te 17 — vatandaşlık",
    line15Reached: "15 çizgisine ulaşıldı ✓",
    line17Reached: "17 çizgisine ulaşıldı ✓",
    lineNotReached: "henüz ulaşılmadı",
    readinessTarget: "Hazırlık hedefi: güvenli şekilde 17'nin üstü — denemelerde düzenli 20+ alana kadar çalış. 15–16 vatandaşlık için yetmez.",
    resultTitle: "Sonucum ne zaman gelir?",
    resultIntro: "Sınav merkezi testini puanlamaz. BAMF puanlar ve belgeyi postayla gönderir. Online sonuç yok, sabit bekleme süresi yok.",
    resultDateLabel: "Sınav günün",
    resultMarkingNow: "BAMF durumu: şu an 27.10.2026 sınav tarihine kadar olan testler puanlanıyor (29.12.2026'da kontrol edildi). Bu yaklaşık 8 hafta bekleme artı posta demek.",
    resultReached: "Sınav gününe zaten ulaşıldı: testin şu an puanlanıyor veya bitti. Belge 1–2 hafta içinde postayla gelmeli.",
    resultNotYet: "Sınav gününe henüz ulaşılmadı. Dürüstçe sınav gününden itibaren yaklaşık 8–11 hafta artı birkaç gün posta hesapla.",
    resultWindow: "Belgen için tahmini aralık",
    resultPost: "Belge puanını gösterir. 33'te 17 ve üzeri vatandaşlık için başarılıdır. Mektubu iyi sakla.",
    resultChase: "12 hafta sonra hâlâ yok mu? Önce sınav merkezine sor. Testinin hangi BAMF bölge ofisinde olduğunu o bilir. Sonra BAMF vatandaş hizmeti yardımcı olur.",
    resultAddress: "Taşındın mı? Yeni adresini hemen merkezine ve BAMF'a bildir — yoksa mektup eski adresine gider.",
    resultLost: "Mektubu kaybettin mi? Yedek belge yalnızca kaybı yazılı olarak bildirirsen (veya aslını geri verirsen) mümkün. Hangi bölge ofisinin sorumlu olduğunu merkezine sor.",
    resultSource: "Kaynak: BAMF sayfası „Einbürgerung in Deutschland“, 29.12.2026'da kontrol edildi. Tahmindir, garanti değildir — bekleme daha uzun veya kısa olabilir.",
    centreTitle: "Sınav merkezi bul",
    centreIntro: "Doğrudan bir BAMF sınav merkezine kayıt olursun (genellikle Volkshochschule). Eyaletinin resmi listesi BAMF sayfasında „Downloads“ altında.",
    centreState: "Eyaletin",
    centrePlz: "Posta kodun (isteğe bağlı, sadece listede arama için)",
    centreSteps: [
      "Eyaletinin resmi BAMF listesini aç (aşağıdaki bağlantı).",
      "Listede şehrini veya posta kodunu ara. Yakındaki küçük yerlerin tarihleri büyük şehirlerden hızlı olabilir.",
      "Merkezi ara veya e-posta gönder: en yakın tarihi ve nasıl kayıt olacağını sor.",
      "Merkeze kayıt ol ve ücreti öde. Sınav tarihini merkez verir.",
      "Emin değil misin? Vatandaşlık dairen de yakınındaki merkezler konusunda danışmanlık verir.",
    ],
    centreFee: "Ücret: deneme başına 25 € — her yerde aynı. Tekrar mümkün, yine 25 €.",
    centreBring: "Sınav günü getir: fotoğraflı geçerli kimlik. Fotoğraflı kimlik yoksa sınav yok.",
    centreNoLive: "Dürüstçe: canlı tarih göstermiyoruz — boş yerleri yalnızca merkezin kendisi bilir. Doğrudan oraya sor.",
    centreOpenBamf: "Resmi BAMF listesini aç ↗",
    centreSource: "Kaynak: BAMF sayfası „Einbürgerung in Deutschland“, 29.12.2026'da kontrol edildi.",
  },
  ru: {
    mockLinesTitle: "Две границы сдачи",
    line15: "15 из 33 — «Leben in Deutschland» (ориентационный курс)",
    line17: "17 из 33 — гражданство",
    line15Reached: "Граница 15 достигнута ✓",
    line17Reached: "Граница 17 достигнута ✓",
    lineNotReached: "ещё не достигнута",
    readinessTarget: "Цель готовности: уверенно выше 17 — тренируйтесь, пока регулярно не будете набирать 20+ в пробных. 15–16 для гражданства недостаточно.",
    resultTitle: "Когда придёт мой результат?",
    resultIntro: "Экзаменационный центр тест не проверяет. BAMF проверяет и присылает свидетельство по почте. Результата онлайн нет, фиксированного времени ожидания нет.",
    resultDateLabel: "День вашего теста",
    resultMarkingNow: "Статус BAMF: сейчас проверяют тесты до даты экзамена 27.10.2026 (проверено 29.12.2026). Это около 8 недель ожидания плюс почта.",
    resultReached: "День вашего теста уже достигнут: тест сейчас проверяют или уже проверили. Свидетельство должно прийти по почте в течение 1–2 недель.",
    resultNotYet: "День вашего теста ещё не достигнут. Честно считайте около 8–11 недель от дня теста плюс несколько дней на почту.",
    resultWindow: "Ориентировочное окно для вашего свидетельства",
    resultPost: "В свидетельстве ваши баллы. От 17 из 33 — сдано для гражданства. Храните письмо.",
    resultChase: "Ничего после 12 недель? Сначала спросите свой экзаменационный центр. Он знает, в каком региональном отделе BAMF ваш тест. Затем поможет служба BAMF для граждан.",
    resultAddress: "Переехали? Сразу сообщите центру и BAMF новый адрес — иначе письмо уйдёт на старый.",
    resultLost: "Потеряли письмо? Замена свидетельства возможна только, если вы письменно заявите о потере (или вернёте оригинал). Спросите центр, какой региональный отдел ответственный.",
    resultSource: "Источник: страница BAMF «Einbürgerung in Deutschland», проверено 29.12.2026. Это оценка, не гарантия — ожидание может быть дольше или короче.",
    centreTitle: "Найти экзаменационный центр",
    centreIntro: "Вы регистрируетесь напрямую в центре BAMF (обычно Volkshochschule). Официальный список для вашей земли — на странице BAMF в разделе «Downloads».",
    centreState: "Ваша земля",
    centrePlz: "Ваш почтовый индекс (необязательно, только для поиска в списке)",
    centreSteps: [
      "Откройте официальный список BAMF для вашей земли (ссылка ниже).",
      "Найдите в списке свой город или индекс. Меньшие городки рядом могут иметь более быстрые даты, чем крупные города.",
      "Позвоните или напишите центру: спросите ближайшую дату и как зарегистрироваться.",
      "Зарегистрируйтесь в центре и оплатите сбор. Дату теста даёт центр.",
      "Не уверены? Ваше ведомство по вопросам гражданства также посоветует центры рядом.",
    ],
    centreFee: "Сбор: 25 € за попытку — везде одинаково. Можно пересдавать, снова 25 €.",
    centreBring: "В день теста возьмите: действительный документ с фото. Без документа с фото — без теста.",
    centreNoLive: "Честно: мы не показываем даты в реальном времени — свободные места знает только сам центр. Спрашивайте напрямую там.",
    centreOpenBamf: "Открыть официальный список BAMF ↗",
    centreSource: "Источник: страница BAMF «Einbürgerung in Deutschland», проверено 29.12.2026.",
  },
};

export function resultWindow(testDateISO: string): { reached: boolean; from: Date; to: Date; chase: Date } {
  const test = new Date(`${testDateISO}T00:00:00`);
  const marking = new Date(`${BAMF_MARKING_UP_TO}T00:00:00`);
  const day = 86400000;
  if (test.getTime() <= marking.getTime()) {
    const now = new Date();
    return { reached: true, from: now, to: new Date(now.getTime() + 14 * day), chase: new Date(test.getTime() + 84 * day) };
  }
  return {
    reached: false,
    from: new Date(test.getTime() + 56 * day),
    to: new Date(test.getTime() + 77 * day),
    chase: new Date(test.getTime() + 84 * day),
  };
}

/** Centre-finder search helper: validates Bundesland + optional PLZ and
 * builds the official BAMF link target. No live availability is claimed. */
export function centreSearch(state: string, plz: string, states: readonly string[]):
  { ok: boolean; state: string; plz: string; url: string } {
  const cleanPlz = plz.replace(/[^0-9]/g, "").slice(0, 5);
  const validState = states.includes(state) ? state : (states[0] ?? "");
  return {
    ok: validState.length > 0 && (cleanPlz.length === 0 || cleanPlz.length === 5),
    state: validState,
    plz: cleanPlz,
    url: BAMF_PAGE_URL,
  };
}
