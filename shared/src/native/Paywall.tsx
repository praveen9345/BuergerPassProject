// Paywall card for the native apps (iOS + Android, shared).
// Original UI copy, German + English. One-time lifetime purchase, no
// subscription. Prices come from the store offering when available;
// the launch / full prices below are the App Store / Play list prices
// (launch €4.99 until 23 Mar 2027, then €6.99) and are shown only as
// labels — the amount actually charged is always the store price.
// Voucher codes: App Store promo codes / Google Play promo codes are
// redeemed in the store app, not here. The field below only stores a
// code on the device (see purchases.ts) — it never unlocks anything.
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export interface PaywallProps {
  /** UI language: "de" or "en" (falls back to English). */
  lang: string;
  /** Localised store price for the lifetime package, e.g. "€6.99". */
  priceString: string;
  /** Launch price label, e.g. "€4.99 launch · until 23 Mar 2027". Omit to hide. */
  launchPriceLabel?: string;
  /** "Everything included" feature lines. */
  features: string[];
  accent: string;
  /** RevenueCat is configured and an offering exists. */
  purchasesReady: boolean;
  busy: boolean;
  /** User tapped Buy — caller runs the store purchase. */
  onPurchase: () => void;
  /** User tapped Restore — caller restores past purchases. */
  onRestore: () => void;
  /** User saved a voucher code — caller stores it (never unlocks). */
  onVoucher: (code: string) => void;
  savedVoucher: string | null;
  /** True when the 5-device limit is reached and this device is not on it. */
  deviceLimitReached?: boolean;
}

const STR: Record<string, Record<string, string>> = {
  de: {
    title: "BuergerPass Pro — einmalig",
    sub: "Alles enthalten, kein Abo, keine weiteren Kosten. Ein Kauf gilt für bis zu 5 Geräte — Handy, Tablet und mehr.",
    devicesNote: "Ein Kauf, bis zu 5 Geräte. Ein altes Gerät kannst du in den Einstellungen entfernen.",
    limitReached:
      "Du nutzt BuergerPass Pro schon auf 5 Geräten. Entferne in den Einstellungen ein altes Gerät, um es hier zu nutzen.",
    buy: "Einmalig kaufen",
    restore: "Kauf wiederherstellen",
    voucherTitle: "Gutschein- / Rabattcode",
    voucherHint:
      "App-Store- und Play-Store-Gutscheincodes werden im App Store bzw. Play Store eingelöst, nicht hier. Der Code wird nur auf deinem Gerät gespeichert.",
    voucherPlaceholder: "Code eingeben",
    voucherSave: "Code speichern",
    voucherSaved: "Code gespeichert.",
    noPurchase: "Kauf ist in dieser Version noch nicht eingerichtet.",
  },
  en: {
    title: "BuergerPass Pro — one-time",
    sub: "Everything included, no subscription, no extra cost. One purchase works on up to 5 devices — phone, tablet and more.",
    devicesNote: "One purchase, up to 5 devices. You can remove an old device in Settings.",
    limitReached:
      "You already use BuergerPass Pro on 5 devices. Remove an old device in Settings to use it on this one.",
    buy: "Buy once",
    restore: "Restore purchase",
    voucherTitle: "Voucher / discount code",
    voucherHint:
      "App Store and Play Store promo codes are redeemed in the App Store or Play Store, not here. The code is only saved on your device.",
    voucherPlaceholder: "Enter code",
    voucherSave: "Save code",
    voucherSaved: "Code saved.",
    noPurchase: "Purchase is not set up in this version yet.",
  },
};

export function Paywall(props: PaywallProps) {
  const t = STR[props.lang] ?? STR.en;
  const [code, setCode] = useState(props.savedVoucher ?? "");
  const [voucherMsg, setVoucherMsg] = useState("");

  return (
    <View>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.price}>{props.priceString}</Text>
      {props.launchPriceLabel ? <Text style={styles.launch}>{props.launchPriceLabel}</Text> : null}
      <Text style={styles.sub}>{t.sub}</Text>
      {props.deviceLimitReached ? <Text style={styles.limit}>{t.limitReached}</Text> : null}
      <Text style={styles.dim}>{t.devicesNote}</Text>
      {props.features.map((f) => (
        <Text key={f} style={styles.feature}>
          {"✓ "}
          {f}
        </Text>
      ))}
      {props.purchasesReady ? (
        <Pressable
          style={[styles.primary, { backgroundColor: props.accent }]}
          disabled={props.busy}
          onPress={props.onPurchase}
        >
          <Text style={styles.primaryText}>{props.busy ? "…" : t.buy}</Text>
        </Pressable>
      ) : (
        <Text style={styles.dim}>{t.noPurchase}</Text>
      )}
      <Pressable style={styles.secondary} disabled={props.busy} onPress={props.onRestore}>
        <Text style={styles.secondaryText}>{t.restore}</Text>
      </Pressable>
      <Text style={[styles.section, { marginTop: 16 }]}>{t.voucherTitle}</Text>
      <TextInput
        style={styles.input}
        value={code}
        onChangeText={setCode}
        placeholder={t.voucherPlaceholder}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Pressable
        style={styles.secondary}
        onPress={() => {
          props.onVoucher(code);
          setVoucherMsg(t.voucherSaved);
        }}
      >
        <Text style={styles.secondaryText}>{t.voucherSave}</Text>
      </Pressable>
      {voucherMsg ? <Text style={styles.dim}>{voucherMsg}</Text> : null}
      <Text style={styles.dim}>{t.voucherHint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "800", color: "#141310" },
  price: { fontSize: 28, fontWeight: "800", color: "#141310", marginTop: 6 },
  launch: { fontSize: 14, fontWeight: "700", color: "#c8102e", marginTop: 2 },
  sub: { fontSize: 14, lineHeight: 20, color: "#6f6a5e", marginTop: 6 },
  feature: { fontSize: 14, lineHeight: 22, color: "#141310", marginTop: 2 },
  section: { fontSize: 14, fontWeight: "800", color: "#141310" },
  primary: { borderRadius: 12, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  secondary: { borderRadius: 12, paddingVertical: 12, alignItems: "center", marginTop: 10, borderWidth: 1, borderColor: "#e8e0cc" },
  secondaryText: { color: "#141310", fontWeight: "700", fontSize: 15 },
  input: { borderWidth: 1, borderColor: "#e8e0cc", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, marginTop: 8, color: "#141310" },
  dim: { fontSize: 13, lineHeight: 18, color: "#6f6a5e", marginTop: 8 },
  limit: { fontSize: 14, lineHeight: 20, color: "#b91c1c", backgroundColor: "#fef2f2", borderRadius: 8, padding: 10, marginTop: 10 },
});
