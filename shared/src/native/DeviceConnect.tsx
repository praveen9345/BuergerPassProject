// Connect another device with a QR code (v1.2).
// How it works, honestly, with no server yet:
// - Device A (the one that bought BuergerPass Pro) shows a QR code.
//   The QR encodes a plain link: buergerpass://connect — scanning it
//   opens BuergerPass on device B and runs Restore Purchases there.
// - The purchase itself is proven by the STORE account, not by the QR:
//   device B must be signed in with the SAME Apple ID / Google account
//   that bought the lifetime pass. If it is, Restore unlocks it and the
//   device is registered in the 5-device list. If it is not, the app
//   says so plainly instead of unlocking.
// - The QR carries no password, no token and no personal data — only the
//   connect link. It cannot unlock a device on its own, so a photo of
//   the QR is useless without the buying store account.
// - Camera and QR libraries are loaded lazily (require) so the app still
//   runs if a library is missing; the screen then explains the manual
//   way: open BuergerPass on the other device and tap Restore purchase.
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const CONNECT_QR_VALUE = "buergerpass://connect";

export interface DeviceConnectProps {
  lang: string;
  accent: string;
  /** Run Restore Purchases on this device; true when it unlocked. */
  onRestore: () => Promise<boolean>;
}

const STR: Record<string, Record<string, string>> = {
  de: {
    title: "Anderes Gerät verbinden",
    showQr: "QR-Code anzeigen",
    scanQr: "QR-Code scannen",
    close: "Schließen",
    how: "So geht's: Auf dem zweiten Gerät BuergerPass öffnen, hier „QR-Code scannen“ tippen und den Code auf diesem Gerät scannen. Danach wird der Kauf wiederhergestellt.",
    needSame: "Wichtig: Das zweite Gerät muss mit derselben Apple-ID / demselben Google-Konto angemeldet sein, mit der/dem der Kauf getätigt wurde.",
    reqTitle: "Was du brauchst",
    req1: "1. Einmal kaufen: BuergerPass Pro einmal auf dem ersten Gerät kaufen. Ein Kauf, kein Abo.",
    req2: "2. Gleiches Konto: Jedes weitere Gerät muss mit derselben Apple-ID (iPhone / iPad) oder demselben Google-Konto (Android) angemeldet sein, mit der/dem gekauft wurde.",
    req3: "3. Bis zu 5 Geräte: Ein Kauf gilt für bis zu 5 Geräte. Das 6. Gerät bleibt gesperrt. Altes Gerät entfernen: Einstellungen → Deine Geräte → altes Gerät entfernen, dann kann ein neues dazu.",
    req4: "4. Apple und Google getrennt: Ein Kauf im App Store gilt nur auf Apple-Geräten, ein Kauf bei Google Play nur auf Android-Geräten.",
    req5: "Kein Konto nötig: Kein Konto in der App, keine E-Mail, kein Passwort, keine zweite Zahlung.",
    scanHint: "Kamera auf den QR-Code richten. Nach dem Scan wird der Kauf automatisch wiederhergestellt.",
    restored: "✓ Verbunden — BuergerPass Pro ist auf diesem Gerät freigeschaltet.",
    notRestored: "Kein Kauf gefunden. Bitte melde dich auf diesem Gerät mit derselben Apple-ID / demselben Google-Konto an, mit der/dem gekauft wurde, und tippe dann auf „Kauf wiederherstellen“.",
    noCamera: "Kamera ist in dieser Version nicht verfügbar. Öffne BuergerPass auf dem anderen Gerät und tippe dort auf „Kauf wiederherstellen“.",
    noQr: "QR-Code ist in dieser Version nicht verfügbar. Öffne BuergerPass auf dem anderen Gerät und tippe dort auf „Kauf wiederherstellen“.",
    scanAgain: "Erneut scannen",
  },
  en: {
    title: "Connect another device",
    showQr: "Show QR code",
    scanQr: "Scan QR code",
    close: "Close",
    how: "How it works: open BuergerPass on the second device, tap “Scan QR code” here, and scan the code shown on this device. The purchase is then restored.",
    needSame: "Important: the second device must be signed in with the same Apple ID / Google account that bought the pass.",
    reqTitle: "What you need",
    req1: "1. Buy once: buy BuergerPass Pro one time on your first device. One purchase, no subscription.",
    req2: "2. Same account: every other device must be signed in with the same Apple ID (iPhone / iPad) or the same Google account (Android) that bought it.",
    req3: "3. Up to 5 devices: one purchase works on up to 5 devices. A 6th device stays locked. Remove an old device: Settings → Your devices → remove the old phone or tablet, then a new one can join.",
    req4: "4. Apple and Google are separate: a purchase in the App Store works only on Apple devices, a purchase on Google Play only on Android devices.",
    req5: "No account needed: no account in the app, no email, no password, no second payment.",
    scanHint: "Point the camera at the QR code. After the scan, the purchase is restored automatically.",
    restored: "✓ Connected — BuergerPass Pro is unlocked on this device.",
    notRestored: "No purchase found. Please sign in on this device with the same Apple ID / Google account that bought the pass, then tap “Restore purchase”.",
    noCamera: "Camera is not available in this version. Open BuergerPass on the other device and tap “Restore purchase” there.",
    noQr: "QR code is not available in this version. Open BuergerPass on the other device and tap “Restore purchase” there.",
    scanAgain: "Scan again",
  },
  uk: {
    title: "Підключити інший пристрій",
    showQr: "Показати QR-код",
    scanQr: "Сканувати QR-код",
    close: "Закрити",
    how: "Як це працює: відкрийте BuergerPass на другому пристрої, натисніть тут «Сканувати QR-код» і відскануйте код, показаний на цьому пристрої. Після цього покупку буде відновлено.",
    needSame: "Важливо: другий пристрій має бути ввійдений з тим самим Apple ID / обліковим записом Google, з якого було куплено.",
    reqTitle: "Що вам потрібно",
    req1: "1. Купити один раз: купіть BuergerPass Pro один раз на першому пристрої. Одна покупка, без підписки.",
    req2: "2. Той самий обліковий запис: кожен інший пристрій має бути ввійдений з тим самим Apple ID (iPhone / iPad) або обліковим записом Google (Android), з якого було куплено.",
    req3: "3. До 5 пристроїв: одна покупка діє на 5 пристроях. 6-й пристрій залишиться заблокованим. Видаліть старий пристрій: Налаштування → Ваші пристрої → видалити старий телефон або планшет, тоді зможе приєднатися новий.",
    req4: "4. Apple і Google окремо: покупка в App Store діє лише на пристроях Apple, покупка в Google Play — лише на Android.",
    req5: "Обліковий запис не потрібен: без облікового запису в застосунку, без електронної пошти, без пароля, без другої оплати.",
    scanHint: "Наведіть камеру на QR-код. Після сканування покупку буде відновлено автоматично.",
    restored: "✓ Підключено — BuergerPass Pro розблоковано на цьому пристрої.",
    notRestored: "Покупку не знайдено. Увійдіть на цьому пристрої з тим самим Apple ID / обліковим записом Google, з якого було куплено, а потім натисніть «Відновити покупку».",
    noCamera: "Камера недоступна в цій версії. Відкрийте BuergerPass на іншому пристрої та натисніть там «Відновити покупку».",
    noQr: "QR-код недоступний у цій версії. Відкрийте BuergerPass на іншому пристрої та натисніть там «Відновити покупку».",
    scanAgain: "Сканувати знову",
  },
  ar: {
    title: "توصيل جهاز آخر",
    showQr: "إظهار رمز QR",
    scanQr: "مسح رمز QR",
    close: "إغلاق",
    how: "كيف يعمل: افتح BuergerPass على الجهاز الثاني، واضغط هنا «مسح رمز QR» وامسح الرمز الظاهر على هذا الجهاز. ثم تُستعاد عملية الشراء.",
    needSame: "مهم: يجب تسجيل دخول الجهاز الثاني بنفس Apple ID / حساب Google الذي تم الشراء به.",
    reqTitle: "ما الذي تحتاجه",
    req1: "1. اشترِ مرة واحدة: اشترِ BuergerPass Pro مرة واحدة على الجهاز الأول. عملية شراء واحدة، بدون اشتراك.",
    req2: "2. الحساب نفسه: يجب تسجيل دخول كل جهاز آخر بنفس Apple ID (آيفون/آيباد) أو نفس حساب Google (أندرويد) الذي تم الشراء به.",
    req3: "3. حتى 5 أجهزة: عملية شراء واحدة تعمل على 5 أجهزة. الجهاز السادس يبقى مقفلاً. احذف جهازاً قديماً: الإعدادات ← أجهزتك ← احذف الهاتف أو الجهاز اللوحي القديم، ثم يمكن لجهاز جديد الانضمام.",
    req4: "4. Apple وGoogle منفصلان: شراء App Store يعمل فقط على أجهزة Apple، وشراء Google Play فقط على أجهزة Android.",
    req5: "لا حاجة لحساب: بدون حساب في التطبيق، بدون بريد إلكتروني، بدون كلمة مرور، بدون دفعة ثانية.",
    scanHint: "وجّه الكاميرا نحو رمز QR. بعد المسح، تُستعاد عملية الشراء تلقائياً.",
    restored: "✓ تم التوصيل — BuergerPass Pro مفتوح على هذا الجهاز.",
    notRestored: "لم يتم العثور على عملية شراء. سجّل الدخول على هذا الجهاز بنفس Apple ID / حساب Google الذي تم الشراء به، ثم اضغط «استعادة الشراء».",
    noCamera: "الكاميرا غير متوفرة في هذه النسخة. افتح BuergerPass على الجهاز الآخر واضغط هناك «استعادة الشراء».",
    noQr: "رمز QR غير متوفر في هذه النسخة. افتح BuergerPass على الجهاز الآخر واضغط هناك «استعادة الشراء».",
    scanAgain: "مسح مرة أخرى",
  },
  tr: {
    title: "Başka cihaz bağla",
    showQr: "QR kodu göster",
    scanQr: "QR kodu tara",
    close: "Kapat",
    how: "Nasıl çalışır: ikinci cihazda BuergerPass'ı aç, burada “QR kodu tara”ya dokun ve bu cihazda gösterilen kodu tara. Ardından satın alım geri yüklenir.",
    needSame: "Önemli: ikinci cihaz, satın alımın yapıldığı aynı Apple ID / Google hesabı ile giriş yapmış olmalıdır.",
    reqTitle: "Neye ihtiyacın var",
    req1: "1. Bir kez satın al: BuergerPass Pro'yu ilk cihazda bir kez satın al. Bir satın alım, abonelik yok.",
    req2: "2. Aynı hesap: diğer her cihaz, satın alımın yapıldığı aynı Apple ID (iPhone / iPad) veya aynı Google hesabı (Android) ile giriş yapmış olmalıdır.",
    req3: "3. En fazla 5 cihaz: bir satın alım 5 cihazda geçerlidir. 6. cihaz kilitli kalır. Eski cihazı kaldır: Ayarlar → Cihazların → eski telefon veya tableti kaldır, sonra yeni cihaz katılabilir.",
    req4: "4. Apple ve Google ayrıdır: App Store satın alımı yalnızca Apple cihazlarda, Google Play satın alımı yalnızca Android cihazlarda geçerlidir.",
    req5: "Hesap gerekmez: uygulamada hesap yok, e-posta yok, şifre yok, ikinci ödeme yok.",
    scanHint: "Kamerayı QR koduna doğrult. Taramadan sonra satın alım otomatik olarak geri yüklenir.",
    restored: "✓ Bağlandı — BuergerPass Pro bu cihazda açıldı.",
    notRestored: "Satın alım bulunamadı. Lütfen bu cihazda satın alımın yapıldığı aynı Apple ID / Google hesabı ile giriş yap, sonra “Satın alımı geri yükle”ye dokun.",
    noCamera: "Kamera bu sürümde kullanılamıyor. Diğer cihazda BuergerPass'ı aç ve orada “Satın alımı geri yükle”ye dokun.",
    noQr: "QR kodu bu sürümde kullanılamıyor. Diğer cihazda BuergerPass'ı aç ve orada “Satın alımı geri yükle”ye dokun.",
    scanAgain: "Tekrar tara",
  },
  ru: {
    title: "Подключить другое устройство",
    showQr: "Показать QR-код",
    scanQr: "Сканировать QR-код",
    close: "Закрыть",
    how: "Как это работает: откройте BuergerPass на втором устройстве, нажмите здесь «Сканировать QR-код» и отсканируйте код, показанный на этом устройстве. После этого покупка будет восстановлена.",
    needSame: "Важно: второе устройство должно быть вошедшим с тем же Apple ID / аккаунтом Google, с которого была совершена покупка.",
    reqTitle: "Что вам нужно",
    req1: "1. Купить один раз: купите BuergerPass Pro один раз на первом устройстве. Одна покупка, без подписки.",
    req2: "2. Тот же аккаунт: каждое другое устройство должно быть вошедшим с тем же Apple ID (iPhone / iPad) или аккаунтом Google (Android), с которого была совершена покупка.",
    req3: "3. До 5 устройств: одна покупка действует на 5 устройствах. 6-е устройство останется заблокированным. Удалите старое устройство: Настройки → Ваши устройства → удалить старый телефон или планшет, тогда сможет присоединиться новое.",
    req4: "4. Apple и Google отдельно: покупка в App Store действует только на устройствах Apple, покупка в Google Play — только на Android.",
    req5: "Аккаунт не нужен: без аккаунта в приложении, без электронной почты, без пароля, без второй оплаты.",
    scanHint: "Наведите камеру на QR-код. После сканирования покупка будет восстановлена автоматически.",
    restored: "✓ Подключено — BuergerPass Pro разблокирован на этом устройстве.",
    notRestored: "Покупка не найдена. Войдите на этом устройстве с тем же Apple ID / аккаунтом Google, с которого была совершена покупка, а затем нажмите «Восстановить покупку».",
    noCamera: "Камера недоступна в этой версии. Откройте BuergerPass на другом устройстве и нажмите там «Восстановить покупку».",
    noQr: "QR-код недоступен в этой версии. Откройте BuergerPass на другом устройстве и нажмите там «Восстановить покупку».",
    scanAgain: "Сканировать снова",
  },
};

function getQr(): any | null {
  try {
    return require("react-native-qrcode-svg").default;
  } catch {
    return null;
  }
}

function getCamera(): any | null {
  try {
    return require("expo-camera");
  } catch {
    return null;
  }
}

export function DeviceConnect(props: DeviceConnectProps) {
  const t = STR[props.lang] ?? STR.en;
  const [mode, setMode] = useState<"none" | "show" | "scan">("none");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanned, setScanned] = useState(false);
  const QRCode = getQr();
  const Camera = getCamera();
  const CameraView = Camera?.CameraView;

  async function handleScanned(data: string) {
    if (scanned || busy) return;
    setScanned(true);
    setBusy(true);
    try {
      // Only our own connect link is accepted; anything else is ignored.
      if (data !== CONNECT_QR_VALUE) {
        setMsg(t.notRestored);
        return;
      }
      const ok = await props.onRestore();
      setMsg(ok ? t.restored : t.notRestored);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <Text style={styles.section}>{t.title}</Text>
      <Text style={styles.dim}>{t.how}</Text>
      <Text style={styles.dim}>{t.needSame}</Text>
      <Text style={styles.reqTitle}>{t.reqTitle}</Text>
      <Text style={styles.req}>{t.req1}</Text>
      <Text style={styles.req}>{t.req2}</Text>
      <Text style={styles.req}>{t.req3}</Text>
      <Text style={styles.req}>{t.req4}</Text>
      <Text style={styles.req}>{t.req5}</Text>
      <View style={styles.row}>
        <Pressable style={[styles.secondary, { borderColor: props.accent }]} onPress={() => { setMode(mode === "show" ? "none" : "show"); setMsg(""); }}>
          <Text style={styles.secondaryText}>{t.showQr}</Text>
        </Pressable>
        <Pressable style={[styles.secondary, { borderColor: props.accent }]} onPress={() => { setMode(mode === "scan" ? "none" : "scan"); setMsg(""); setScanned(false); }}>
          <Text style={styles.secondaryText}>{t.scanQr}</Text>
        </Pressable>
      </View>

      {mode === "show" ? (
        <View style={styles.qrBox}>
          {QRCode ? (
            <QRCode value={CONNECT_QR_VALUE} size={200} />
          ) : (
            <Text style={styles.dim}>{t.noQr}</Text>
          )}
          <Text style={styles.dim}>{CONNECT_QR_VALUE}</Text>
        </View>
      ) : null}

      {mode === "scan" ? (
        <View style={styles.qrBox}>
          {CameraView ? (
            <CameraView
              style={styles.camera}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }: { data: string }) => handleScanned(data)}
            />
          ) : (
            <Text style={styles.dim}>{t.noCamera}</Text>
          )}
          <Text style={styles.dim}>{t.scanHint}</Text>
          {scanned && !busy ? (
            <Pressable style={styles.secondary} onPress={() => setScanned(false)}>
              <Text style={styles.secondaryText}>{t.scanAgain}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      {mode !== "none" ? (
        <Pressable style={styles.secondary} onPress={() => { setMode("none"); setMsg(""); }}>
          <Text style={styles.secondaryText}>{t.close}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: "800", marginTop: 18, marginBottom: 8, color: "#0a2540" },
  reqTitle: { fontSize: 15, fontWeight: "800", marginTop: 14, color: "#0a2540" },
  req: { fontSize: 14, color: "#334155", lineHeight: 20, marginTop: 6 },
  dim: { fontSize: 14, color: "#4b5563", lineHeight: 20, marginTop: 6 },
  msg: { fontSize: 14, lineHeight: 20, color: "#0a2540", backgroundColor: "#fef3c7", borderRadius: 12, padding: 12, marginTop: 10 },
  row: { flexDirection: "row", gap: 10, marginTop: 10 },
  secondary: { minHeight: 52, justifyContent: "center", paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, alignItems: "center", marginTop: 10, borderWidth: 2, backgroundColor: "#fff", flex: 1 },
  secondaryText: { color: "#141310", fontSize: 15, fontWeight: "800" },
  qrBox: { alignItems: "center", marginTop: 14, padding: 16, borderWidth: 1, borderColor: "#e8e0cc", borderRadius: 16, backgroundColor: "#fff" },
  camera: { width: 260, height: 260, borderRadius: 12, overflow: "hidden" },
});
