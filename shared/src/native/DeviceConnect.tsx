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
  dim: { fontSize: 14, color: "#64748b", lineHeight: 20, marginTop: 6 },
  msg: { fontSize: 14, lineHeight: 20, color: "#0a2540", backgroundColor: "#fef3c7", borderRadius: 12, padding: 12, marginTop: 10 },
  row: { flexDirection: "row", gap: 10, marginTop: 10 },
  secondary: { minHeight: 52, justifyContent: "center", paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, alignItems: "center", marginTop: 10, borderWidth: 2, backgroundColor: "#fff", flex: 1 },
  secondaryText: { fontSize: 15, fontWeight: "800" },
  qrBox: { alignItems: "center", marginTop: 14, padding: 16, borderWidth: 1, borderColor: "#e8e0cc", borderRadius: 16, backgroundColor: "#fff" },
  camera: { width: 260, height: 260, borderRadius: 12, overflow: "hidden" },
});
