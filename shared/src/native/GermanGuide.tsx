// BuergerPass test-day guide (G19 centre finder + G20 result estimator),
// 6 languages. Honest version: official BAMF list link + guidance, no
// live dates claim. Facts checked 29 Dec 2026 (see ../guide.ts).
import React, { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { GUIDE, BAMF_PAGE_URL, resultWindow, type GuideLang } from "../guide";

export function GermanGuide({ lang, states, bundesland, accent }: {
  lang: string; states: string[]; bundesland: string; accent: string;
}) {
  const g = GUIDE[(lang as GuideLang)] ?? GUIDE.de;
  const [testDate, setTestDate] = useState("");
  const [plz, setPlz] = useState("");
  const [state, setState] = useState(bundesland || states[0] || "");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(testDate) && !Number.isNaN(new Date(`${testDate}T00:00:00`).getTime());
  const win = validDate ? resultWindow(testDate) : null;
  const fmt = (d: Date) => d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.title}>✉️ {g.resultTitle}</Text>
        <Text style={styles.body}>{g.resultIntro}</Text>
        <Text style={styles.strong}>{g.resultMarkingNow}</Text>
        <Text style={styles.label}>{g.resultDateLabel} (JJJJ-MM-TT)</Text>
        <TextInput placeholderTextColor="#5b5648" value={testDate} onChangeText={setTestDate} placeholder="2026-11-15"
          style={styles.input} autoCapitalize="none" />
        {win ? (
          <View style={styles.windowBox}>
            <Text style={styles.body}>{win.reached ? g.resultReached : g.resultNotYet}</Text>
            <Text style={styles.strong}>{g.resultWindow}: {fmt(win.from)} – {fmt(win.to)}</Text>
            <Text style={styles.dim}>{g.resultChase} ({fmt(win.chase)})</Text>
          </View>
        ) : null}
        <Text style={styles.body}>{g.resultPost}</Text>
        <Text style={styles.body}>{g.resultAddress}</Text>
        <Text style={styles.body}>{g.resultLost}</Text>
        <Text style={styles.dim}>{g.resultSource}</Text>
        <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={() => Linking.openURL(BAMF_PAGE_URL)}>
          <Text style={styles.primaryText}>BAMF ↗</Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>📍 {g.centreTitle}</Text>
        <Text style={styles.body}>{g.centreIntro}</Text>
        <Text style={styles.label}>{g.centreState}</Text>
        <View style={styles.pills}>
          {states.map((s) => (
            <Pressable key={s} onPress={() => setState(s)}
              style={[styles.pill, state === s && { backgroundColor: accent, borderColor: accent }]}>
              <Text style={[styles.pillText, state === s && { color: "#ffffff" }]}>{s}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>{g.centrePlz}</Text>
        <TextInput placeholderTextColor="#5b5648" value={plz} onChangeText={(v) => setPlz(v.replace(/[^0-9]/g, "").slice(0, 5))}
          placeholder="10115" keyboardType="number-pad" style={styles.input} />
        {g.centreSteps.map((step, i) => (
          <Text key={step} style={styles.body}>{i + 1}. {step}</Text>
        ))}
        <Text style={styles.strong}>{g.centreFee}</Text>
        <Text style={styles.strong}>{g.centreBring}</Text>
        <Text style={styles.dim}>{g.centreNoLive}</Text>
        <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={() => Linking.openURL(BAMF_PAGE_URL)}>
          <Text style={styles.primaryText}>{g.centreOpenBamf} · {state}{plz ? ` · ${plz}` : ""}</Text>
        </Pressable>
        <Text style={styles.dim}>{g.centreSource}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: "#cbbfa3", borderRadius: 16, padding: 16, marginBottom: 12, backgroundColor: "#ffffff" },
  title: { fontSize: 20, fontWeight: "800", color: "#141310", marginBottom: 8 },
  body: { fontSize: 15, lineHeight: 22, color: "#141310", marginBottom: 8 },
  strong: { fontSize: 15, lineHeight: 22, fontWeight: "700", color: "#141310", marginBottom: 8 },
  dim: { fontSize: 13, lineHeight: 19, color: "#5b5648", marginBottom: 8 },
  label: { fontSize: 14, fontWeight: "700", color: "#141310", marginTop: 8, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: "#a89a7a", borderRadius: 12, padding: 14, fontSize: 16, color: "#141310", backgroundColor: "#ffffff", minHeight: 52, marginBottom: 8 },
  windowBox: { backgroundColor: "#f7f4ec", borderRadius: 12, padding: 12, marginBottom: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  pill: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, borderWidth: 1, borderColor: "#a89a7a", backgroundColor: "#ffffff" },
  pillText: { fontSize: 14, fontWeight: "700", color: "#141310" },
  primary: { minHeight: 52, justifyContent: "center", alignItems: "center", borderRadius: 26, paddingHorizontal: 18, paddingVertical: 14, marginTop: 8, marginBottom: 8 },
  primaryText: { color: "#ffffff", fontSize: 16, fontWeight: "800", textAlign: "center" },
});
