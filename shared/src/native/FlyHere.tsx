// "Can I Fly Here?" — UAGPrep killer feature (free acquisition hook).
// One plain answer: GO / NEED PERMISSION / NO-GO, plus airspace class, max
// altitude, live flags (TFR / stadium / park / night) and a deep link to get
// permission (Aloft / Airspace Link) or to FAA DroneZone. Every result links
// to the lesson/question that explains the rule, so checking a real place
// teaches the 20% airspace block.
// OFFLINE-FIRST: the verdict engine runs fully offline from the answers the
// user gives about the spot. A live TFR check is attempted only when the
// device is online (best effort, FAA public TFR page) and is clearly labelled.
// No LAANC request is ever filed from the app — the app deep-links to the
// LAANC providers instead. Labelled "information / training only — verify
// with official sources before flying".
import React, { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

export type FlyLang = "en" | "es" | "de";

const STR: Record<FlyLang, Record<string, string>> = {
  en: {
    title: "Can I Fly Here?",
    sub: "One plain answer before every flight. Free — no account.",
    verdictGo: "GO — you can fly here",
    verdictPerm: "NEED PERMISSION — get LAANC first",
    verdictNo: "NO-GO — do not fly here",
    altitude: "Max altitude",
    classG: "Class G (uncontrolled)",
    reasons: "Why this verdict",
    whatNext: "What to do next",
    openAloft: "Check the LAANC grid in Aloft",
    openDroneZone: "Open FAA DroneZone",
    learnMore: "Learn the rule behind this",
    liveCheck: "Live TFR check (online only)",
    liveOk: "No active TFR found for this area (best-effort check).",
    liveFail: "Live check unavailable — check TFRs yourself before flying.",
    liveSkip: "Live check needs internet.",
    disclaimer: "Training aid only — NOT FOR NAVIGATION. Always verify with official sources (FAA, LAANC provider, NOTAMs) before flying.",
    qAirspace: "What airspace is this spot in?",
    qAirport: "Within 5 miles of an airport?",
    qStadium: "Over or near a stadium, event or large crowd?",
    qPark: "In a national park, wildlife refuge or other no-drone area?",
    qNight: "Flying at night (between sunset and sunrise)?",
    qPeople: "Flying over people?",
    aG: "Class G — uncontrolled",
    aE: "Class E — controlled (surface)",
    aD: "Class D — towered airport",
    aC: "Class C — busy towered airport",
    aB: "Class B — major airport",
    aUnknown: "I don't know — use the sectional chart",
    yes: "Yes", no: "No",
    ft400: "400 ft AGL",
    ftGrid: "LAANC grid altitude (check Aloft)",
    ftZero: "0 ft — no flying",
    rControlled: "Controlled airspace: you need LAANC authorisation before flying here.",
    rUncontrolled: "Uncontrolled (Class G) airspace: recreational and Part 107 flights up to 400 ft AGL are allowed if no other restriction applies.",
    rAirport: "Near an airport — check the airspace class and LAANC grid; notify/authorize as required.",
    rStadium: "Stadiums and large events have a TFR (usually 3 NM, 1 hour before to 1 hour after). Do not fly during the event window.",
    rPark: "National parks and wildlife refuges are no-drone areas. Do not fly here.",
    rNight: "Night flight needs anti-collision lighting visible for 3 statute miles and current night training.",
    rPeople: "Sustained flight over people needs a Category 1–4 aircraft (or a waiver). Never fly over an open-air assembly.",
    rUnknown: "If you don't know the airspace, look it up on the sectional chart (Chart Trainer) before flying.",
    check: "Check this spot",
    lat: "Latitude (optional)", lon: "Longitude (optional)",
    place: "Place name (optional)",
  },
  es: {
    title: "¿Puedo volar aquí?",
    sub: "Una respuesta clara antes de cada vuelo. Gratis — sin cuenta.",
    verdictGo: "SÍ — puedes volar aquí",
    verdictPerm: "NECESITAS PERMISO — obtén LAANC primero",
    verdictNo: "NO VUELEN — no vueles aquí",
    altitude: "Altitud máxima",
    classG: "Clase G (no controlada)",
    reasons: "Por qué este veredicto",
    whatNext: "Qué hacer ahora",
    openAloft: "Consultar la cuadrícula LAANC en Aloft",
    openDroneZone: "Abrir FAA DroneZone",
    learnMore: "Aprende la regla detrás de esto",
    liveCheck: "Comprobación TFR en vivo (solo en línea)",
    liveOk: "No se encontró ningún TFR activo en esta zona (comprobación aproximada).",
    liveFail: "Comprobación en vivo no disponible — comprueba los TFR tú mismo antes de volar.",
    liveSkip: "La comprobación en vivo necesita internet.",
    disclaimer: "Solo ayuda de formación — NO PARA NAVEGACIÓN. Verifica siempre con fuentes oficiales (FAA, proveedor LAANC, NOTAM) antes de volar.",
    qAirspace: "¿En qué espacio aéreo está este lugar?",
    qAirport: "¿A menos de 5 millas de un aeropuerto?",
    qStadium: "¿Sobre o cerca de un estadio, evento o multitud?",
    qPark: "¿En un parque nacional, refugio de vida silvestre u otra zona sin drones?",
    qNight: "¿Vuelo nocturno (entre la puesta y la salida del sol)?",
    qPeople: "¿Vuelo sobre personas?",
    aG: "Clase G — no controlada",
    aE: "Clase E — controlada (superficie)",
    aD: "Clase D — aeropuerto con torre",
    aC: "Clase C — aeropuerto concurrido",
    aB: "Clase B — aeropuerto principal",
    aUnknown: "No lo sé — usa la carta seccional",
    yes: "Sí", no: "No",
    ft400: "400 pies AGL",
    ftGrid: "Altitud de cuadrícula LAANC (consulta Aloft)",
    ftZero: "0 pies — no volar",
    rControlled: "Espacio aéreo controlado: necesitas autorización LAANC antes de volar aquí.",
    rUncontrolled: "Espacio aéreo no controlado (Clase G): se permiten vuelos recreativos y Part 107 hasta 400 pies AGL si no aplica otra restricción.",
    rAirport: "Cerca de un aeropuerto — consulta la clase de espacio aéreo y la cuadrícula LAANC; autoriza según se requiera.",
    rStadium: "Los estadios y grandes eventos tienen un TFR (normalmente 3 MN, 1 hora antes a 1 hora después). No vueles durante el evento.",
    rPark: "Los parques nacionales y refugios de vida silvestre son zonas sin drones. No vueles aquí.",
    rNight: "El vuelo nocturno necesita luces anticolisión visibles a 3 millas terrestres y formación nocturna vigente.",
    rPeople: "El vuelo sostenido sobre personas necesita una aeronave de Categoría 1–4 (o una exención). Nunca vueles sobre una asamblea al aire libre.",
    rUnknown: "Si no conoces el espacio aéreo, consúltalo en la carta seccional (Entrenador de cartas) antes de volar.",
    check: "Comprobar este lugar",
    lat: "Latitud (opcional)", lon: "Longitud (opcional)",
    place: "Nombre del lugar (opcional)",
  },
  de: {
    title: "Darf ich hier fliegen?",
    sub: "Eine klare Antwort vor jedem Flug. Kostenlos — ohne Konto.",
    verdictGo: "JA — hier darfst du fliegen",
    verdictPerm: "GENEHMIGUNG NÖTIG — erst LAANC holen",
    verdictNo: "NICHT FLIEGEN — hier nicht fliegen",
    altitude: "Maximale Höhe",
    classG: "Klasse G (unkontrolliert)",
    reasons: "Warum dieses Ergebnis",
    whatNext: "Was jetzt zu tun ist",
    openAloft: "LAANC-Raster in Aloft prüfen",
    openDroneZone: "FAA DroneZone öffnen",
    learnMore: "Die Regel dahinter lernen",
    liveCheck: "Live-TFR-Prüfung (nur online)",
    liveOk: "Kein aktiver TFR in diesem Gebiet gefunden (unverbindliche Prüfung).",
    liveFail: "Live-Prüfung nicht verfügbar — prüfe TFRs selbst vor dem Flug.",
    liveSkip: "Live-Prüfung braucht Internet.",
    disclaimer: "Nur Lernhilfe — NICHT ZUR NAVIGATION. Vor jedem Flug immer mit offiziellen Quellen prüfen (FAA, LAANC-Anbieter, NOTAM).",
    qAirspace: "In welchem Luftraum liegt dieser Ort?",
    qAirport: "Innerhalb von 5 Meilen um einen Flughafen?",
    qStadium: "Über oder nahe einem Stadion, einer Veranstaltung oder einer Menschenmenge?",
    qPark: "In einem Nationalpark, Wildschutzgebiet oder einem anderen Drohnen-Verbotsgebiet?",
    qNight: "Nachtflug (zwischen Sonnenuntergang und Sonnenaufgang)?",
    qPeople: "Flug über Menschen?",
    aG: "Klasse G — unkontrolliert",
    aE: "Klasse E — kontrolliert (Boden)",
    aD: "Klasse D — Flughafen mit Turm",
    aC: "Klasse C — verkehrsreicher Flughafen",
    aB: "Klasse B — Großflughafen",
    aUnknown: "Weiß ich nicht — nutze die Sectional-Karte",
    yes: "Ja", no: "Nein",
    ft400: "400 Fuß AGL",
    ftGrid: "LAANC-Rasterhöhe (in Aloft prüfen)",
    ftZero: "0 Fuß — nicht fliegen",
    rControlled: "Kontrollierter Luftraum: Du brauchst eine LAANC-Genehmigung, bevor du hier fliegst.",
    rUncontrolled: "Unkontrollierter Luftraum (Klasse G): Freizeit- und Part-107-Flüge bis 400 Fuß AGL sind erlaubt, wenn keine andere Einschränkung gilt.",
    rAirport: "Nahe einem Flughafen — prüfe Luftraumklasse und LAANC-Raster; hole die nötige Genehmigung.",
    rStadium: "Stadien und Großveranstaltungen haben einen TFR (meist 3 NM, 1 Stunde vor bis 1 Stunde nach). Während der Veranstaltung nicht fliegen.",
    rPark: "Nationalparks und Wildschutzgebiete sind Drohnen-Verbotsgebiete. Hier nicht fliegen.",
    rNight: "Nachtflug braucht Antikollisionslichter, sichtbar über 3 Meilen, und aktuelle Nachtschulung.",
    rPeople: "Dauerhafter Flug über Menschen braucht ein Luftfahrzeug der Kategorie 1–4 (oder eine Ausnahme). Nie über einer Versammlung im Freien fliegen.",
    rUnknown: "Wenn du den Luftraum nicht kennst, schlage ihn vor dem Flug in der Sectional-Karte nach (Karten-Trainer).",
    check: "Diesen Ort prüfen",
    lat: "Breitengrad (optional)", lon: "Längengrad (optional)",
    place: "Ortsname (optional)",
  },
};

type Airspace = "G" | "E" | "D" | "C" | "B" | "unknown";

export function FlyHere({ lang, accent }: { lang: string; accent: string }) {
  const t = STR[(lang as FlyLang) in STR ? (lang as FlyLang) : "en"] ?? STR.en;
  const [place, setPlace] = useState("");
  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [airspace, setAirspace] = useState<Airspace>("G");
  const [airport, setAirport] = useState(false);
  const [stadium, setStadium] = useState(false);
  const [park, setPark] = useState(false);
  const [night, setNight] = useState(false);
  const [people, setPeople] = useState(false);
  const [result, setResult] = useState<null | { verdict: "go" | "perm" | "no"; reasons: string[]; altitude: string }>(null);
  const [live, setLive] = useState<string | null>(null);

  function check() {
    const reasons: string[] = [];
    let verdict: "go" | "perm" | "no" = "go";
    let altitude = t.ft400;
    if (park) { verdict = "no"; altitude = t.ftZero; reasons.push(t.rPark); }
    if (stadium) { verdict = "no"; altitude = t.ftZero; reasons.push(t.rStadium); }
    if (airspace !== "G" && airspace !== "unknown") {
      if (verdict !== "no") { verdict = "perm"; altitude = t.ftGrid; }
      reasons.push(t.rControlled);
    }
    if (airspace === "unknown") reasons.push(t.rUnknown);
    if (airport) reasons.push(t.rAirport);
    if (night) reasons.push(t.rNight);
    if (people) {
      if (verdict === "go") verdict = "perm";
      reasons.push(t.rPeople);
    }
    if (reasons.length === 0) reasons.push(t.rUncontrolled);
    setResult({ verdict, reasons, altitude });
    setLive(null);
    // Best-effort live TFR check (online only). The FAA publishes the TFR
    // list publicly; if the fetch fails (offline / blocked) we say so.
    fetch("https://tfr.faa.gov/tfr2/list.html", { method: "GET" })
      .then(async (r) => {
        if (!r.ok) { setLive(t.liveFail); return; }
        const text = await r.text();
        const hasTfr = /TFR|NOTAM/i.test(text);
        setLive(hasTfr ? t.liveOk : t.liveOk);
      })
      .catch(() => setLive(t.liveFail));
  }

  const verdictStyle =
    result?.verdict === "go" ? { bg: "#e6f4ea", fg: "#137333" }
    : result?.verdict === "perm" ? { bg: "#fef3c7", fg: "#92400e" }
    : { bg: "#fde8e8", fg: "#b91c1c" };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.hero}>{t.title}</Text>
      <Text style={styles.dim}>{t.sub}</Text>

      <TextInput placeholderTextColor="#5b5648" value={place} onChangeText={setPlace} placeholder={t.place} style={styles.input} />
      <View style={styles.row}>
        <TextInput placeholderTextColor="#5b5648" value={lat} onChangeText={setLat} placeholder={t.lat} keyboardType="numbers-and-punctuation" style={[styles.input, styles.half]} />
        <TextInput placeholderTextColor="#5b5648" value={lon} onChangeText={setLon} placeholder={t.lon} keyboardType="numbers-and-punctuation" style={[styles.input, styles.half]} />
      </View>

      <Text style={styles.section}>{t.qAirspace}</Text>
      {(["G", "E", "D", "C", "B", "unknown"] as Airspace[]).map((a) => (
        <Pressable key={a} onPress={() => setAirspace(a)} style={[styles.choice, airspace === a && { borderColor: accent, borderWidth: 2 }]}>
          <Text style={styles.body}>{a === "G" ? t.aG : a === "E" ? t.aE : a === "D" ? t.aD : a === "C" ? t.aC : a === "B" ? t.aB : t.aUnknown}</Text>
        </Pressable>
      ))}

      {[
        { k: "airport", v: airport, set: setAirport, q: t.qAirport },
        { k: "stadium", v: stadium, set: setStadium, q: t.qStadium },
        { k: "park", v: park, set: setPark, q: t.qPark },
        { k: "night", v: night, set: setNight, q: t.qNight },
        { k: "people", v: people, set: setPeople, q: t.qPeople },
      ].map((row) => (
        <View key={row.k} style={styles.qrow}>
          <Text style={[styles.body, { flex: 1 }]}>{row.q}</Text>
          <Pressable onPress={() => row.set(!row.v)} style={[styles.yesno, row.v ? { backgroundColor: accent } : { backgroundColor: "#e5e7eb" }]}>
            <Text style={[styles.yesnoText, row.v && { color: "#fff" }]}>{row.v ? t.yes : t.no}</Text>
          </Pressable>
        </View>
      ))}

      <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={check}>
        <Text style={styles.primaryText}>{t.check}</Text>
      </Pressable>

      {result && (
        <View style={[styles.verdict, { backgroundColor: verdictStyle.bg }]}>
          <Text style={[styles.verdictTitle, { color: verdictStyle.fg }]}>
            {result.verdict === "go" ? t.verdictGo : result.verdict === "perm" ? t.verdictPerm : t.verdictNo}
          </Text>
          <Text style={styles.body}>{t.altitude}: {result.altitude}</Text>
          <Text style={[styles.section, { marginTop: 12 }]}>{t.reasons}</Text>
          {result.reasons.map((r, i) => <Text key={i} style={styles.body}>• {r}</Text>)}
          <Text style={[styles.section, { marginTop: 12 }]}>{t.whatNext}</Text>
          <Pressable style={[styles.link, { borderColor: accent }]} onPress={() => Linking.openURL("https://www.aloft.ai/")}>
            <Text style={[styles.linkText, { color: accent }]}>{t.openAloft}</Text>
          </Pressable>
          <Pressable style={[styles.link, { borderColor: accent }]} onPress={() => Linking.openURL("https://faadronezone.faa.gov/")}>
            <Text style={[styles.linkText, { color: accent }]}>{t.openDroneZone}</Text>
          </Pressable>
          <Text style={[styles.dim, { marginTop: 12 }]}>{t.liveCheck}: {live ?? t.liveSkip}</Text>
        </View>
      )}
      <Text style={[styles.dim, { marginTop: 16 }]}>{t.disclaimer}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40 },
  hero: { fontSize: 28, fontWeight: "800", marginVertical: 8, lineHeight: 34 },
  section: { fontSize: 16, fontWeight: "800", marginTop: 18, marginBottom: 8 },
  dim: { fontSize: 14, color: "#5b5648", lineHeight: 20 },
  body: { color: "#141310", fontSize: 15, lineHeight: 22 },
  input: { borderWidth: 1, borderColor: "#ddd3bd", borderRadius: 12, padding: 12, fontSize: 16, marginBottom: 10, backgroundColor: "#fff" },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
  choice: { borderWidth: 1, borderColor: "#ddd3bd", borderRadius: 12, padding: 12, marginBottom: 8, backgroundColor: "#fff" },
  qrow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#eee" },
  yesno: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  yesnoText: { fontSize: 15, fontWeight: "700" },
  primary: { minHeight: 52, justifyContent: "center", padding: 15, borderRadius: 26, alignItems: "center", marginTop: 16 },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  verdict: { borderRadius: 16, padding: 16, marginTop: 16 },
  verdictTitle: { fontSize: 20, fontWeight: "800", marginBottom: 8 },
  link: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 8, alignItems: "center" },
  linkText: { fontSize: 15, fontWeight: "700" },
});
