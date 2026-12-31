// Generic trainer shell shared by both native apps (iOS + Android).
// One codebase, two projects: the app wrapper passes its bank, exam config,
// languages, labels, colours and extras. Progress lives in AsyncStorage
// (fully offline). Paywall: RevenueCat entitlement when configured; a clearly
// labelled preview unlock in test builds (never a real purchase).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { drawMock, readiness, shuffle } from "../exam";
import { canAccessQuestion, canStartMock } from "../paywall";
import type { Question } from "../types";
import { Store, type AppState, emptyState } from "./storage";
import {
  checkEntitlement,
  detectPaidDownloadUnlock,
  getLifetimeOffering,
  getVoucherCode,
  purchasePackage,
  restorePurchases,
  saveVoucherCode,
} from "./purchases";
import { Paywall } from "./Paywall";
import { DeviceConnect } from "./DeviceConnect";
import {
  MAX_DEVICES,
  deviceLabel,
  getRegisteredDevices,
  registerDevice,
  removeDevice,
  type RegisteredDevice,
} from "./deviceLimit";
import { Quiz, type QuizQuestion, type QuizResult } from "./Quiz";
import { FlyHere } from "./FlyHere";
import { CitizenshipCheck } from "./CitizenshipCheck";
import { GermanGuide } from "./GermanGuide";
import { GUIDE, type GuideLang } from "../guide";

export interface ChartSpot { id: string; x: number; y: number; label: string; title: string; detail: string; rule: string }
export interface TrainerConfig {
  appId: string;
  storageKey: string;
  title: string;
  subtitle: string;
  accent: string;
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  dim: string;
  border: string;
  bank: Question[];
  examCount: number;
  examMinutes: number;
  passMark: number;
  topicWeights: Record<string, number>;
  freeQuestions: number;
  freeMocks: number;
  priceLabel: string;
  /** Launch-price badge on the paywall, e.g. "€4.99 launch · until 23 Mar 2027". Omit to hide. */
  launchPriceLabel?: string;
  entitlementId: string;
  languages: { code: string; label: string; rtl?: boolean }[];
  defaultLang: string;
  labelsFor: (lang: string) => Record<string, string>;
  topics: string[];
  states?: string[];
  disclaimer: string;
  chartSpots?: Record<string, ChartSpot[]>;
  legend?: Record<string, { symbol: string; name: string; meaning: string }[]>;
  metars?: Record<string, { raw: string; tokens: [string, string][]; verdict: string }[]>;
  lessons?: Record<string, { id: string; topic: string; title: string; minutes: number; body: string[]; traps: string[] }[]>;
  chartImage?: any;
  chartEdition?: string;
  explainTemplate?: (q: Question, lang: string) => { explanation: string; translation: string; keyword: string } | null;
  /** Lazy per-language real explanation lookup (size audit 29 Dec 2026):
   *  when set, quiz/results explanations resolve through this instead of
   *  embedding all languages on every bank question. */
  explanationFor?: (id: string, lang: string) => string | undefined;
  // Killer feature (free acquisition hook, audit 2026-12-21): UAGPrep gets
  // "Can I Fly Here?", BuergerPass gets the "Einbürgerungs-Check". Rendered
  // as its own tab (right after Home) and as a hero card on Home.
  killer?: { label: string; icon: string; kind: "fly" | "check"; sub: string };
  /** Short tab label for the killer feature ("Fly Here" / "Check") — the
   * full label does not fit a 360px tab bar and was truncating. */
  killerShort?: string;
  /** App logo shown in the header (require("../assets/icon.png")). */
  logoImage?: any;
  /** Topic whose mock questions must come from the user's state only
   * (German "Bundesland"). Web mock = 30 general + 3 from YOUR state. */
  stateTopic?: string;
  // German free tier: 1 free mock per day (not 1 in total). When true, the
  // mock gate counts only today's mocks.
  freeMockPerDay?: boolean;
}

type Tab = "home" | "killer" | "learn" | "chart" | "practice" | "mock" | "progress" | "settings";
type Session =
  | { kind: "quiz"; mode: "practice" | "mock" | "flashcards"; title: string; questions: QuizQuestion[] }
  | { kind: "results"; result: QuizResult; questions: QuizQuestion[] }
  | { kind: "lesson"; id: string }
  | null;

const EN_FALLBACK: Record<string, string> = {
  home: "Home", learn: "Learn", chart: "Chart", practice: "Practice", mock: "Mock Exam", progress: "Progress", settings: "Settings",
  next: "Next", back: "Back", finish: "Finish", submit: "Submit", exit: "Exit", question: "Question", of: "of",
  answered: "Answered", right: "Correct!", wrong: "Not quite.", reveal: "Reveal", recallPrompt: "Try to recall the answer, then reveal it.",
  knewIt: "I knew it", stillLearning: "Still learning", keyword: "Keyword", unanswered: "Some questions are unanswered",
  submitAnyway: "Submit anyway?", yesSubmit: "Submit anyway", correctAnswer: "Correct answer", mockStart: "Start mock exam",
  passed: "Passed!", failed: "Not passed yet", reviewMisses: "Review misses", newMock: "New mock", streak: "day streak",
  readiness: "Readiness", seen: "seen", accuracy: "Accuracy", free: "Free", pro: "Pro", unlock: "Unlock", locked: "Locked",
  language: "Language", reset: "Reset progress", resetConfirm: "Delete all progress? This cannot be undone.",
  testDate: "Test date", dailyGoal: "Daily goal", save: "Save", saved: "Saved", topics: "Topics", mistakes: "Mistake drill",
  bookmarks: "Bookmarks", allQuestions: "All questions", stateDrill: "State drill", pictureDrill: "Picture questions",
  quickQuiz: "Quick quiz · 10 questions", flashcards: "Flashcards", due: "Due for review", lessons: "Lessons",
  legend: "Symbol legend", metar: "METAR decoder", chartTrainer: "Chart Trainer", disclaimer: "", studyPlan: "Study plan",
  accuracyByTopic: "Accuracy by topic", today: "Today's session", noMocks: "No mocks yet", mockHistory: "Mock history",
  sessionHistory: "Session history", noSessions: "No sessions yet", start: "Start", search: "Search", chooseState: "Your state",
  examInfo: "", freeTier: "Free tier", proFeatures: "Pro unlocks everything", previewNote: "Preview unlock (test build only — real purchase via the App Store / Google Play in the released app).",
};

export function Trainer({ config }: { config: TrainerConfig }) {
  const store = useMemo(() => new Store(config.storageKey), [config.storageKey]);
  const [state, setState] = useState<AppState>(emptyState());
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  // Bottom tab bar: use the real safe-area inset (iPhone home indicator,
  // Android gesture bar) so labels never sit under the system bar.
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session>(null);
  const [lang, setLang] = useState(config.defaultLang);
  const [bundesland, setBundesland] = useState(""); // v1.0.1: no silent default — onboarding asks (was Berlin, states[2])
  const [entitled, setEntitled] = useState(false);
  const [preview, setPreview] = useState(false);
  const [purchasesReady, setPurchasesReady] = useState(false);
  /** v1.0 paid-download buyer (iOS / Android) — stays unlocked in v1.1. */
  const [paidDownload, setPaidDownload] = useState(false);
  /** 5-device limit (v1.1): true when this device is NOT on the list and
   * 5 devices already are. Preview unlock bypasses the limit (test only). */
  const [deviceLimitReached, setDeviceLimitReached] = useState(false);
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [thisDeviceId, setThisDeviceId] = useState("");
  /** Real store price of the lifetime package, when RevenueCat is set up. */
  const [priceString, setPriceString] = useState("");
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [savedVoucher, setSavedVoucher] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  /** Plain-language notice banner (empty drills, locked mock, …). Never a
   * blank screen: every dead end explains itself and offers the next step. */
  const [notice, setNotice] = useState("");
  /** First-run onboarding (German: pick language + Bundesland). The web app
   * onboards; the native app silently defaulted to Berlin — a real user
   * could study the wrong state's questions without noticing. */
  const [onboarded, setOnboarded] = useState(!config.states);

  const labels = useMemo(() => ({ ...EN_FALLBACK, ...config.labelsFor(lang) }), [config, lang]);
  const L = (k: string) => labels[k] ?? EN_FALLBACK[k] ?? k;
  // LF = L with a real fallback. Plain `LF("newKey", "text")` never fell
  // back, because L returns the key itself when missing — v1.0.0 showed
  // raw keys like "loading" in a few places for exactly this reason.
  const LF = (k: string, fb: string) => labels[k] ?? EN_FALLBACK[k] ?? fb;
  const rtl = config.languages.find((l) => l.code === lang)?.rtl ?? false;
  // The learner's 310: 300 general + the 10 of their Bundesland — the same
  // my310 the website uses. Practice, readiness and "seen" all count
  // against 310, never the full 460 catalogue. (Bug Dec 31, 2026: readiness
  // capped at 74% because bankSize was config.bank.length = 460, and drills
  // could show the other 15 states' questions.) With no stateTopic (e.g.
  // Part 107) the learner bank is the whole bank.
  const myBank = useMemo(
    () => (config.stateTopic
      ? config.bank.filter((q) => q.topic !== config.stateTopic || (q as any).state === bundesland)
      : config.bank),
    [config, bundesland],
  );
  // v1.1 gate: full app = RevenueCat "lifetime" entitlement OR the
  // clearly-labelled preview unlock OR a v1.0 paid download — AND, for
  // the two paid paths, this device must be within the 5-device limit.
  // The paid download path must NOT break v1.0 behaviour: v1.0 buyers
  // already paid €6.99, so they are never asked to pay again in v1.1.
  // The preview unlock bypasses the device limit (test builds only).
  const isPro = (preview && !purchasesReady) || ((entitled || paidDownload) && !deviceLimitReached);

  useEffect(() => {
    (async () => {
      // v1.0.1 crash hardening: if ANY of these steps throws, the app must
      // still reach the home screen. Previously a rejection here left the
      // app stuck on "Loading…" forever, which reads as a crash on a phone.
      try {
        const s = await store.load();
        setState(s);
        const l = typeof s.settings.language === "string" ? s.settings.language : config.defaultLang;
        setLang(l);
        if (typeof s.settings.bundesland === "string") setBundesland(s.settings.bundesland);
        if (s.settings.previewUnlocked) setPreview(true);
        if (s.settings.onboarded === true) setOnboarded(true);
        const ent = await checkEntitlement(config.entitlementId);
        setEntitled(ent.entitled);
        setPurchasesReady(ent.configured);
        // v1.0 paid-download grandfathering (iOS + Android): a device
        // that already has saved app state was a paid install.
        const paidDl = await detectPaidDownloadUnlock(config.storageKey);
        setPaidDownload(paidDl);
        // 5-device limit: only paid paths register a device. When the
        // limit is reached this device stays locked until an old device
        // is removed in Settings (see the Devices section below).
        // NOTE: the list is stored on this device only until the server
        // exists — see deviceLimit.ts. Do not claim cross-device
        // enforcement yet.
        if (ent.entitled || paidDl) {
          const check = await registerDevice();
          setDevices(check.devices);
          setThisDeviceId(check.thisDeviceId);
          setDeviceLimitReached(!check.allowed);
        } else {
          setDevices(await getRegisteredDevices());
        }
        const offering = await getLifetimeOffering(config.entitlementId);
        if (offering?.priceString) setPriceString(offering.priceString);
        setSavedVoucher(await getVoucherCode());
      } catch {
        // Start clean rather than stuck: empty state + defaults.
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function persist(next: AppState) {
    setState(next);
    await store.save(next);
  }

  const progress = state.progress;
  const seen = myBank.filter((q) => progress[q.id]).length;
  const mastered = myBank.filter((q) => (progress[q.id]?.streak ?? 0) >= 2).length;
  const bestMock = state.mocks.length ? Math.max(...state.mocks.map((m) => m.score)) : 0;
  const readyPct = readiness({ seen, bankSize: myBank.length, masteredTwice: mastered, bestMockCorrect: bestMock, mockTotal: config.examCount });
  const correctTotal = myBank.reduce((a, q) => a + (progress[q.id]?.correct ?? 0), 0);
  const seenTotal = myBank.reduce((a, q) => a + (progress[q.id]?.seen ?? 0), 0);
  const accuracy = seenTotal ? Math.round((correctTotal / seenTotal) * 100) : 0;
  const due = myBank.filter((q) => progress[q.id] && progress[q.id].dueAt <= Date.now()).length;
  // Day streak (web parity): consecutive days with at least one session.
  const streak = useMemo(() => {
    const days = new Set(state.attempts.map((a) => new Date(a.createdAt).toDateString()));
    let n = 0;
    const d = new Date();
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }, [state.attempts]);

  const freePool = config.bank.filter((_, i) => i % Math.ceil(config.bank.length / config.freeQuestions) === 0).slice(0, config.freeQuestions);
  const accessible = (idx: number) => canAccessQuestion({ id: config.entitlementId, active: isPro }, { freeQuestionCount: config.freeQuestions, freeMockCount: config.freeMocks }, idx);

  function toQuiz(q: Question): QuizQuestion {
    return { id: q.id, topic: q.topic, text: q.text, choices: q.choices, correct: q.correct, explanation: config.explanationFor?.(q.id, lang) ?? q.explanation, explanationByLang: (q as any).explanationByLang, citation: q.citation, chart: q.chart, picture: (q as any).picture, state: (q as any).state, stemImage: (q as any).stemImage, optionImages: (q as any).optionImages };
  }

  function startQuiz(mode: "practice" | "mock" | "flashcards", title: string, questions: Question[]) {
    recordedRef.current = new Set();
    // v1.0.1: never open an empty quiz — Quiz with 0 questions rendered a
    // blank white screen (bookmarks/mistakes with nothing saved yet).
    if (!questions.length) {
      setNotice(LF("emptyDrill", "Nothing here yet — answer some questions first, then this will fill up."));
      return;
    }
    setNotice("");
    if (mode === "mock") {
      // Legacy state (onboarded before the Bundesland guard below): never
      // draw a mock from mixed states — send the learner to Settings to
      // pick their Bundesland first.
      if (config.stateTopic && !bundesland) {
        setNotice(LF("pickStateFirst", "Pick your Bundesland first — 3 of your 33 exam questions come from it."));
        setTab("settings");
        return;
      }
      const today = new Date().toDateString();
      const mocksUsed = config.freeMockPerDay
        ? state.mocks.filter((m) => new Date(m.createdAt).toDateString() === today).length
        : state.mocks.length;
      if (!canStartMock({ id: config.entitlementId, active: isPro }, { freeQuestionCount: config.freeQuestions, freeMockCount: config.freeMocks }, mocksUsed)) {
        setNotice(LF("mockUsed", "Your free mock is used up — unlock Pro for unlimited mocks, or come back tomorrow."));
        setTab("settings");
        return;
      }
      // v1.0.1 parity fix (German): the mock's Bundesland questions must
      // come from YOUR state, not any of the 16 states. The web mock is
      // 30 general + 3 from your Bundesland; the native mock drew any state.
      const mockBank = config.stateTopic && bundesland
        ? config.bank.filter((q) => q.topic !== config.stateTopic || (q as any).state === bundesland)
        : config.bank;
      const mock = drawMock(mockBank as any, { questionCount: config.examCount, durationMin: config.examMinutes, passMark: config.passMark, topicWeights: config.topicWeights });
      setSession({ kind: "quiz", mode, title, questions: mock.map(toQuiz) });
    } else {
      setSession({ kind: "quiz", mode, title, questions: shuffle(questions).map(toQuiz) });
    }
  }

  /** Free 10-question diagnostic (web parity): "how ready am I right now?" */
  function startDiagnostic() {
    startQuiz("practice", LF("diagnostic", "Free diagnostic · 10 questions"), shuffle(myBank).slice(0, 10));
  }

  /** Chart gauntlet (web parity, Part 107): 15 chart questions in a row. */
  function startGauntlet() {
    startQuiz("practice", LF("gauntlet", "Chart gauntlet · 15 questions"), shuffle(config.bank.filter((q) => q.chart)).slice(0, 15));
  }

  /** SRS due drill: questions due for review right now. */
  function startDue() {
    startQuiz("practice", LF("dueReview", "Due for review"), myBank.filter((q) => {
      const p = progress[q.id];
      return p && p.dueAt <= Date.now();
    }));
  }

  /** Weakest-topic drill (web parity): practise your lowest-accuracy topic. */
  function startWeakest() {
    const rows = perTopic().filter((t) => t.seen > 0).sort((a, b) => a.pct - b.pct);
    const weakest = rows[0];
    if (!weakest) { startDiagnostic(); return; }
    startQuiz("practice", weakest.topic, myBank.filter((q) => q.topic === weakest.topic));
  }

  const recordedRef = useRef<Set<string>>(new Set());
  const stateRef = useRef(state);
  stateRef.current = state;
  async function recordOne(a: { questionId: string; topic: string; correct: boolean }) {
    if (recordedRef.current.has(a.questionId)) return;
    recordedRef.current.add(a.questionId);
    await persist(store.recordAnswer(stateRef.current, a.questionId, a.topic, a.correct));
  }
  async function finishQuiz(result: QuizResult, questions: QuizQuestion[]) {
    let next = stateRef.current;
    for (const a of result.answers) {
      // Practice/flashcards answers were recorded as given (onAnswer);
      // unanswered practice questions are not "wrong", they are unseen.
      // Mock blanks still count as seen-wrong, like the real test.
      if (recordedRef.current.has(a.questionId)) continue;
      if (a.answered === false && session?.kind === "quiz" && session.mode !== "mock") continue;
      const q = questions.find((x) => x.id === a.questionId);
      next = store.recordAnswer(next, a.questionId, q?.topic ?? "", a.correct);
    }
    next = store.saveSession(next, session?.kind === "quiz" ? session.mode : "practice", "", result.total, result.correct, result.durationSec);
    await persist(next);
    setSession({ kind: "results", result, questions });
  }

  function perTopic() {
    return config.topics.map((t) => {
      const ps = Object.values(progress).filter((p) => {
        const q = myBank.find((b) => b.id === p.questionId);
        return q?.topic === t;
      });
      const c = ps.reduce((a, p) => a + p.correct, 0);
      const s = ps.reduce((a, p) => a + p.seen, 0);
      const total = myBank.filter((q) => q.topic === t).length;
      return { topic: t, pct: s ? Math.round((c / s) * 100) : 0, seen: ps.length, total };
    });
  }

  if (!loaded) {
    return <View style={[styles.center, { backgroundColor: config.bg }]}><Text>{LF("loading", "Loading…")}</Text></View>;
  }

  if (session?.kind === "quiz") {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: config.bg }]} edges={["top", "bottom"]}>
        <Quiz
          questions={session.questions}
          mode={session.mode}
          title={session.title}
          timeLimitSec={session.mode === "mock" ? config.examMinutes * 60 : undefined}
          accent={config.accent}
          labels={labels}
          lang={lang}
          explain={config.explainTemplate ? (q) => config.explainTemplate!(config.bank.find((b) => b.id === q.id)!, lang) : undefined}
          renderExtra={config.chartImage && session.questions[0]?.chart ? () => <Image source={config.chartImage} style={styles.chartImg} resizeMode="contain" /> : undefined}
          onAnswer={(a) => { void recordOne(a); }}
          onFinish={(r) => finishQuiz(r, session.questions)}
          onExit={() => setSession(null)}
        />
      </SafeAreaView>
    );
  }

  if (session?.kind === "results") {
    const { result } = session;
    const pct = Math.round((result.correct / result.total) * 100);
    const passed = result.correct >= config.passMark;
    const misses = session.questions.filter((q) => !result.answers.find((a) => a.questionId === q.id)?.correct);
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: config.bg }]} edges={["top", "bottom"]}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
          <Text style={styles.bigScore}>{result.correct}/{result.total} · {pct}%</Text>
          <Text style={styles.resultTitle}>{passed ? L("passed") : L("failed")}</Text>
          <Text style={styles.dim}>{L("mockHistory")}: {state.mocks.length} {L("mock")} · {L("accuracy")}: {accuracy}%</Text>
          {config.states ? (
            <View style={[styles.card, { backgroundColor: config.surface, borderColor: config.border, marginTop: 16 }]}>
              <Text style={styles.cardTitle}>{(GUIDE[lang as GuideLang] ?? GUIDE.de).mockLinesTitle}</Text>
              <Text style={styles.body}>{result.correct >= 15 ? "✓" : "○"} {(GUIDE[lang as GuideLang] ?? GUIDE.de).line15} — {result.correct >= 15 ? (GUIDE[lang as GuideLang] ?? GUIDE.de).line15Reached : (GUIDE[lang as GuideLang] ?? GUIDE.de).lineNotReached}</Text>
              <Text style={styles.body}>{result.correct >= 17 ? "✓" : "○"} {(GUIDE[lang as GuideLang] ?? GUIDE.de).line17} — {result.correct >= 17 ? (GUIDE[lang as GuideLang] ?? GUIDE.de).line17Reached : (GUIDE[lang as GuideLang] ?? GUIDE.de).lineNotReached}</Text>
              <Text style={styles.dim}>{(GUIDE[lang as GuideLang] ?? GUIDE.de).readinessTarget}</Text>
            </View>
          ) : null}
          <Text style={[styles.section, { marginTop: 20 }]}>{L("reviewMisses")} ({misses.length})</Text>
          {misses.map((q) => {
            const mine = result.answers.find((a) => a.questionId === q.id);
            return (
              <View key={q.id} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                <Text style={styles.qSmall}>{q.text}</Text>
                <Text style={styles.wrongAns}>✗ {mine ? q.choices[mine.correct ? q.correct : 0] : ""}</Text>
                <Text style={styles.rightAns}>✓ {q.choices[q.correct]}</Text>
                {(config.explanationFor?.(q.id, lang) ?? q.explanationByLang?.[lang] ?? q.explanation) ? <Text style={styles.dim}>{config.explanationFor?.(q.id, lang) ?? q.explanationByLang?.[lang] ?? q.explanation}</Text> : null}
                {q.citation ? <Text style={styles.cite}>{q.citation}</Text> : null}
              </View>
            );
          })}
          <Pressable style={[styles.primary, { backgroundColor: config.accent }]} onPress={() => { setSession(null); setTab("home"); }}>
            <Text style={styles.primaryText}>{LF("newMock", "Done")}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // First-run onboarding (German only): language + Bundesland, then start.
  // Plain language, one obvious button, no way to study the wrong state.
  if (!onboarded && config.states) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: config.bg }]} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={styles.page}>
          {config.logoImage ? <Image source={config.logoImage} style={styles.logo} resizeMode="contain" /> : null}
          <Text style={styles.hero}>{config.title}</Text>
          <Text style={[styles.dim, { fontSize: 16, lineHeight: 24 }]}>{LF("onboardSub", "Pick your state — 3 of your 33 exam questions come from it. The exam is in German; help is in your language.")}</Text>
          <Text style={styles.section}>{L("language")}</Text>
          <View style={styles.pills}>
            {config.languages.map((l) => (
              <Pressable key={l.code} onPress={() => setLang(l.code)} style={[styles.pill, lang === l.code && { backgroundColor: config.accent, borderColor: config.accent }]}>
                <Text style={[styles.pillText, lang === l.code && { color: "#fff" }]}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.section}>{L("chooseState")}</Text>
          <View style={styles.pills}>
            {config.states.map((s) => (
              <Pressable key={s} onPress={() => setBundesland(s)} style={[styles.pill, bundesland === s && { backgroundColor: config.accent, borderColor: config.accent }]}>
                <Text style={[styles.pillText, bundesland === s && { color: "#fff" }]}>{s}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[styles.primary, { backgroundColor: config.accent, marginTop: 24, opacity: bundesland ? 1 : 0.5 }]}
            disabled={!bundesland}
            onPress={async () => {
              const n = { ...state, settings: { ...state.settings, language: lang, bundesland, onboarded: true } };
              await persist(n);
              setOnboarded(true);
            }}
          >
            <Text style={styles.primaryText}>{LF("startNow", "Start learning →")}</Text>
          </Pressable>
          {!bundesland ? <Text style={[styles.dim, { marginTop: 8 }]}>{LF("pickStateFirst", "Pick your Bundesland first — 3 of your 33 exam questions come from it.")}</Text> : null}
          <Text style={[styles.dim, { marginTop: 16 }]}>{config.disclaimer}</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "home", label: L("home"), icon: "🏠" },
    ...(config.killer ? [{ id: "killer" as Tab, label: config.killerShort ?? config.killer.label, icon: config.killer.icon }] : []),
    { id: "learn", label: L("learn"), icon: "📚" },
    ...(config.chartSpots ? [{ id: "chart" as Tab, label: L("chart"), icon: "✈️" }] : []),
    { id: "practice", label: L("practice"), icon: "✎" },
    { id: "mock", label: L("mock"), icon: "⏱️" },
    { id: "progress", label: L("progress"), icon: "📈" },
    { id: "settings", label: L("settings"), icon: "⚙️" },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: config.bg, direction: rtl ? "rtl" : "ltr" } as any]} edges={["top"]}>
      <View style={styles.header}>
        {config.logoImage ? <Image source={config.logoImage} style={styles.logoSmall} resizeMode="contain" /> : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.brandTitle}>{config.title}</Text>
          <Text style={styles.brandSub} numberOfLines={1}>{LF("subtitle", config.subtitle)}</Text>
        </View>
        {streak > 0 ? <View style={styles.streakBadge}><Text style={styles.streakText}>🔥 {streak} {L("streak")}</Text></View> : null}
      </View>
      {notice ? (
        <Pressable style={styles.notice} onPress={() => setNotice("")}>
          <Text style={styles.noticeText}>{notice}</Text>
        </Pressable>
      ) : null}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
        {tab === "killer" && config.killer && (
          <View>
            {config.killer.kind === "fly"
              ? <FlyHere lang={lang} accent={config.accent} />
              : <CitizenshipCheck lang={lang} accent={config.accent} testPassed={bestMock >= config.passMark} />}
          </View>
        )}

        {tab === "home" && (
          <View>
            <Text style={styles.hero}>{seen === 0 ? (LF("welcomeTitle", "Pass your test — start free")) : (LF("welcomeBack", "Keep going — you're on track"))}</Text>
            <Text style={[styles.dim, { fontSize: 16, lineHeight: 24, marginBottom: 12 }]}>
              {seen === 0
                ? (LF("welcomeSub", "10 free questions tell you where you stand. No account, no card — just start."))
                : (LF("welcomeBackSub", "Your next step is below. A few minutes a day is enough."))}
            </Text>
            <Pressable style={[styles.primary, { backgroundColor: config.accent }]} onPress={startDiagnostic}>
              <Text style={styles.primaryText}>{LF("startFree", "▶  Start free test · 10 questions")}</Text>
            </Pressable>
            <Pressable style={[styles.secondary, { borderColor: config.accent }]} onPress={() => startQuiz("mock", L("mock"), myBank)}>
              <Text style={[styles.secondaryText, { color: config.accent }]}>{L("mockStart")} · {config.examCount} {LF("questionsWord", "questions")} · {config.examMinutes} min</Text>
            </Pressable>
            {config.killer ? (
              <Pressable style={[styles.killerCard, { backgroundColor: config.accent }]} onPress={() => setTab("killer")}>
                <Text style={styles.killerIcon}>{config.killer.icon}</Text>
                <Text style={styles.killerTitle}>{config.killer.label} — {L("free")}</Text>
                <Text style={styles.killerSub}>{LF("killerSub", config.killer.sub)}</Text>
              </Pressable>
            ) : null}
            <View style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
              {config.states ? <GermanGuide lang={lang} states={config.states} bundesland={bundesland} accent={config.accent} /> : null}
            <Text style={styles.section}>{L("readiness")}</Text>
              <Text style={[styles.bigScore, { color: readyPct >= 70 ? "#177245" : config.accent }]}>{readyPct}%</Text>
              <View style={styles.bar}><View style={[styles.barFill, { width: `${readyPct}%`, backgroundColor: readyPct >= 70 ? "#177245" : config.accent }]} /></View>
              <Text style={styles.dim}>{seen} / {myBank.length} {L("seen")} · {mastered} ✓✓ · {L("mock")}: {bestMock}/{config.examCount}</Text>
              <View style={styles.tiles}>
                <View style={[styles.tile, { backgroundColor: config.surface2 }]}><Text style={styles.tileNum}>{seen}</Text><Text style={styles.dim}>{L("seen")}</Text></View>
                <View style={[styles.tile, { backgroundColor: config.surface2 }]}><Text style={styles.tileNum}>{accuracy}%</Text><Text style={styles.dim}>{L("accuracy")}</Text></View>
                <View style={[styles.tile, { backgroundColor: config.surface2 }]}><Text style={styles.tileNum}>{due}</Text><Text style={styles.dim}>{L("due")}</Text></View>
              </View>
            </View>
            <Text style={styles.section}>{LF("howItWorks", "How it works")}</Text>
            {[
              { n: "1", t: LF("step1", "Answer 10 free questions"), b: LF("step1b", "Find out what you already know — and what to learn next.") },
              { n: "2", t: LF("step2", "Practise your weak spots"), b: LF("step2b", "Missed questions come back until you know them.") },
              { n: "3", t: LF("step3", "Pass the timed mock"), b: LF("step3b", `Exactly like the real test: ${config.examCount} questions, ${config.examMinutes} minutes, ${config.passMark} to pass.`) },
            ].map((s) => (
              <View key={s.n} style={[styles.stepRow, { backgroundColor: config.surface, borderColor: config.border }]}>
                <View style={[styles.stepNum, { backgroundColor: config.accent }]}><Text style={styles.stepNumText}>{s.n}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{s.t}</Text>
                  <Text style={styles.dim}>{s.b}</Text>
                </View>
              </View>
            ))}
            <Text style={styles.section}>{L("today")}</Text>
            {due > 0 ? (
              <Pressable style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={startDue}>
                <Text style={styles.cardTitle}>↻ {LF("dueReview", "Due for review")} ({due})</Text>
                <Text style={styles.dim}>{LF("dueSub", "Questions you should repeat today.")}</Text>
              </Pressable>
            ) : null}
            <Pressable style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={startWeakest}>
              <Text style={styles.cardTitle}>🎯 {LF("weakest", "Practise your weakest topic")}</Text>
              <Text style={styles.dim}>{LF("weakestSub", "One tap — we pick the topic you get wrong most.")}</Text>
            </Pressable>
            <Pressable style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("flashcards", L("flashcards"), myBank.slice(0, 20))}>
              <Text style={styles.cardTitle}>{L("flashcards")}</Text>
              <Text style={styles.dim}>20 {LF("questionsWord", "questions")}</Text>
            </Pressable>
            <Text style={styles.section}>{L("accuracyByTopic")}</Text>
            {perTopic().map((t) => (
              <View key={t.topic} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                <Text style={styles.cardTitle}>{t.topic} — {t.pct}%</Text>
                <View style={styles.bar}><View style={[styles.barFill, { width: `${t.pct}%`, backgroundColor: config.accent }]} /></View>
                <Text style={styles.dim}>{t.seen}/{t.total} {L("seen")}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === "learn" && (
          <View>
            <Text style={styles.hero}>{L("learn")}</Text>
            {config.lessons ? (
              (config.lessons[lang] ?? config.lessons.en ?? []).map((ls) => (
                <View key={ls.id} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                  <Text style={styles.cardTitle}>{ls.title}</Text>
                  <Text style={styles.dim}>{ls.topic} · {ls.minutes} min</Text>
                  {ls.body.map((b, i) => <Text key={i} style={styles.body}>{b}</Text>)}
                  {ls.traps.map((t, i) => <Text key={i} style={styles.trap}>⚠️ {t}</Text>)}
                </View>
              ))
            ) : (
              config.topics.map((t) => (
                <Pressable key={t} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("practice", t, myBank.filter((q) => q.topic === t))}>
                  <Text style={styles.cardTitle}>{t}</Text>
                  <Text style={styles.dim}>{myBank.filter((q) => q.topic === t).length} {LF("questionsWord", "questions")}</Text>
                </Pressable>
              ))
            )}
          </View>
        )}

        {tab === "chart" && config.chartSpots && (
          <View>
            <Text style={styles.hero}>{L("chartTrainer")}</Text>
            <Text style={[styles.dim, { fontSize: 15, lineHeight: 22, marginBottom: 12 }]}>{LF("chartSub", "Tap the real sectional chart, learn the airspace, then test yourself.")}</Text>
            <Pressable style={[styles.primary, { backgroundColor: config.accent }]} onPress={startGauntlet}>
              <Text style={styles.primaryText}>{LF("gauntlet", "✈  Chart gauntlet · 15 questions")}</Text>
            </Pressable>
            {config.chartImage ? <Image source={config.chartImage} style={styles.chartImg} resizeMode="contain" /> : null}
            {config.chartEdition ? <Text style={styles.dim}>{config.chartEdition}</Text> : null}
            <Text style={styles.dim}>{LF("notForNav", "For training only — NOT FOR NAVIGATION.")}</Text>
            {(config.chartSpots[lang] ?? config.chartSpots.en ?? []).map((s) => (
              <View key={s.id} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                <Text style={styles.cardTitle}>{s.label} — {s.title}</Text>
                <Text style={styles.body}>{s.detail}</Text>
                <Text style={styles.trap}>{s.rule}</Text>
              </View>
            ))}
            <Text style={styles.section}>{L("legend")}</Text>
            {(config.legend?.[lang] ?? config.legend?.en ?? []).map((it, i) => (
              <View key={i} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                <Text style={styles.cardTitle}>{it.symbol} {it.name}</Text><Text style={styles.dim}>{it.meaning}</Text>
              </View>
            ))}
          </View>
        )}

        {tab === "practice" && (
          <View>
            <Text style={styles.hero}>{L("practice")}</Text>
            <TextInput placeholderTextColor="#5b5648" value={search} onChangeText={setSearch} placeholder={L("search")} style={[styles.input, { backgroundColor: config.surface, borderColor: config.border }]} />
            {/* v1.0.1: search actually searches now. Before, typing did nothing. */}
            {search.trim() ? (
              <View>
                <Text style={styles.section}>{LF("searchResults", "Matching questions")}</Text>
                {myBank.filter((q) => q.text.toLowerCase().includes(search.trim().toLowerCase()) || q.id.toLowerCase() === search.trim().toLowerCase()).slice(0, 10).map((q) => (
                  <Pressable key={q.id} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("practice", q.topic, [q])}>
                    <Text style={styles.qSmall} numberOfLines={2}>{q.text}</Text>
                    <Text style={styles.dim}>{q.topic}{q.state ? ` · ${q.state}` : ""}</Text>
                  </Pressable>
                ))}
                {myBank.filter((q) => q.text.toLowerCase().includes(search.trim().toLowerCase())).length === 0 ? (
                  <Text style={styles.dim}>{LF("noResults", "No questions match that — try a shorter word.")}</Text>
                ) : null}
              </View>
            ) : null}
            {config.topics.map((t, i) => {
              const pool = myBank.filter((q) => q.topic === t);
              return (
                <Pressable key={t} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("practice", t, pool)}>
                  <Text style={styles.cardTitle}>{t}</Text>
                  <Text style={styles.dim}>{pool.length} {LF("questionsWord", "questions")}</Text>
                </Pressable>
              );
            })}
            <Pressable style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("practice", L("mistakes"), myBank.filter((q) => (progress[q.id]?.wrong ?? 0) > 0))}>
              <Text style={styles.cardTitle}>{L("mistakes")}</Text>
              <Text style={styles.dim}>{myBank.filter((q) => (progress[q.id]?.wrong ?? 0) > 0).length} {LF("questionsWord", "questions")}</Text>
            </Pressable>
            <Pressable style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]} onPress={() => startQuiz("practice", L("bookmarks"), myBank.filter((q) => state.bookmarks.includes(q.id)))}>
              <Text style={styles.cardTitle}>{L("bookmarks")} ({state.bookmarks.length})</Text>
            </Pressable>
            {config.metars ? (
              <View>
                <Text style={styles.section}>{L("metar")}</Text>
                {(config.metars[lang] ?? config.metars.en ?? []).map((m, i) => (
                  <View key={i} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                    <Text style={styles.mono}>{m.raw}</Text>
                    {m.tokens.map(([tok, meaning], j) => <Text key={j} style={styles.body}>{tok} — {meaning}</Text>)}
                    <Text style={styles.trap}>{m.verdict}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        )}

        {tab === "mock" && (
          <View>
            <Text style={styles.hero}>{L("mock")}</Text>
            <View style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
              <Text style={styles.cardTitle}>{config.examCount} {LF("questionsWord", "questions")} · {config.examMinutes} min · {LF("passMark", "pass")} {config.passMark}</Text>
              <Text style={styles.dim}>{L("examInfo")}</Text>
            </View>
            <Pressable style={[styles.primary, { backgroundColor: config.accent }]} onPress={() => startQuiz("mock", L("mock"), myBank)}>
              <Text style={styles.primaryText}>{L("mockStart")}</Text>
            </Pressable>
            <Text style={styles.section}>{L("mockHistory")}</Text>
            {state.mocks.length === 0 ? <Text style={styles.dim}>{L("noMocks")}</Text> : state.mocks.map((m, i) => (
              <Text key={i} style={styles.body}>{m.score}/{m.total} · {new Date(m.createdAt).toLocaleDateString()}</Text>
            ))}
          </View>
        )}

        {tab === "progress" && (
          <View>
            <Text style={styles.hero}>{L("progress")}</Text>
            <Text style={[styles.bigScore, { color: readyPct >= 70 ? "#177245" : config.accent }]}>{readyPct}%</Text>
            <Text style={styles.dim}>{seen} / {myBank.length} {L("seen")} · {L("accuracy")}: {accuracy}%</Text>
            {perTopic().map((t) => (
              <View key={t.topic} style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
                <Text style={styles.cardTitle}>{t.topic} — {t.pct}%</Text>
                <View style={styles.bar}><View style={[styles.barFill, { width: `${t.pct}%`, backgroundColor: config.accent }]} /></View>
              </View>
            ))}
            <Text style={styles.section}>{L("sessionHistory")}</Text>
            {state.attempts.length === 0 ? <Text style={styles.dim}>{L("noSessions")}</Text> : state.attempts.slice(0, 10).map((a) => (
              <Text key={a.id} style={styles.body}>{a.mode} · {a.correct}/{a.total} · {new Date(a.createdAt).toLocaleDateString()}</Text>
            ))}
          </View>
        )}

        {tab === "settings" && (
          <View>
            <Text style={styles.hero}>{L("settings")}</Text>
            <Text style={styles.section}>{L("language")}</Text>
            <View style={styles.pills}>
              {config.languages.map((l) => (
                <Pressable key={l.code} onPress={async () => { setLang(l.code); const n = { ...state, settings: { ...state.settings, language: l.code } }; await persist(n); }} style={[styles.pill, lang === l.code && { backgroundColor: "#141310" }]}>
                  <Text style={[styles.pillText, lang === l.code && { color: "#fff" }]}>{l.label}</Text>
                </Pressable>
              ))}
            </View>
            {config.states ? (
              <View>
                <Text style={styles.section}>{L("chooseState")}</Text>
                <View style={styles.pills}>
                  {config.states.map((s) => (
                    <Pressable key={s} onPress={async () => { setBundesland(s); const n = { ...state, settings: { ...state.settings, bundesland: s } }; await persist(n); }} style={[styles.pill, bundesland === s && { backgroundColor: "#141310" }]}>
                      <Text style={[styles.pillText, bundesland === s && { color: "#fff" }]}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <Text style={styles.section}>{isPro ? L("pro") : L("free")}</Text>
            <View style={[styles.card, { backgroundColor: config.surface, borderColor: config.border }]}>
              {isPro ? (
                <View>
                  <Text style={styles.cardTitle}>
                    {paidDownload && !entitled ? `✓ ${L("pro")} — ${LF("paidDownload", "paid download, unlocked")}` : `✓ ${L("pro")}`}
                  </Text>
                  <Text style={styles.dim}>{L("proFeatures")}</Text>
                  <Pressable
                    style={[styles.primary, { backgroundColor: config.accent, marginTop: 12 }]}
                    onPress={async () => { const result = await restorePurchases(config.entitlementId); if (result.ok) { setEntitled(true); const check = await registerDevice(); setDevices(check.devices); setThisDeviceId(check.thisDeviceId); setDeviceLimitReached(!check.allowed); } else if (result.error) { setNotice(result.error); } }}
                  >
                    <Text style={styles.primaryText}>{LF("restore", "Restore purchase")}</Text>
                  </Pressable>
                  {devices.length > 0 ? (
                    <View>
                      <Text style={[styles.section, { marginTop: 16 }]}>{LF("yourDevices", "Your devices")} ({devices.length}/{MAX_DEVICES})</Text>
                      <Text style={styles.dim}>{LF("devicesHint", "One purchase works on up to 5 devices. Remove an old device to free a slot — for example when you get a new phone.")}</Text>
                      {devices.map((d) => (
                        <View key={d.id} style={[styles.card, { backgroundColor: config.surface2, borderColor: config.border, marginTop: 8 }]}>
                          <Text style={styles.cardTitle}>{deviceLabel(d, thisDeviceId)}</Text>
                          <Pressable
                            style={[styles.secondary, { marginTop: 6 }]}
                            onPress={async () => {
                              const next = await removeDevice(d.id);
                              setDevices(next);
                              // If a slot freed up, try registering this device again.
                              if (deviceLimitReached) {
                                const check = await registerDevice();
                                setDevices(check.devices);
                                setThisDeviceId(check.thisDeviceId);
                                setDeviceLimitReached(!check.allowed);
                              }
                            }}
                          >
                            <Text style={styles.secondaryText}>{LF("removeDevice", "Remove this device")}</Text>
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : (
                <Paywall
                  lang={lang}
                  priceString={priceString || config.priceLabel}
                  launchPriceLabel={config.launchPriceLabel}
                  features={Array.isArray(labels.proFeatures) ? (labels.proFeatures as string[]) : [String(L("proFeatures"))]}
                  accent={config.accent}
                  purchasesReady={purchasesReady}
                  busy={purchaseBusy}
                  onPurchase={async () => {
                    setPurchaseBusy(true);
                    try {
                      const result = await purchasePackage(config.entitlementId);
                      if (result.ok) {
                        setEntitled(true);
                        const check = await registerDevice();
                        setDevices(check.devices);
                        setThisDeviceId(check.thisDeviceId);
                        setDeviceLimitReached(!check.allowed);
                      } else if (result.error) {
                        setNotice(result.error);
                      }
                    } finally { setPurchaseBusy(false); }
                  }}
                  onRestore={async () => {
                    setPurchaseBusy(true);
                    try {
                      const result = await restorePurchases(config.entitlementId);
                      if (result.ok) {
                        setEntitled(true);
                        const check = await registerDevice();
                        setDevices(check.devices);
                        setThisDeviceId(check.thisDeviceId);
                        setDeviceLimitReached(!check.allowed);
                      } else if (result.error) {
                        setNotice(result.error);
                      }
                    } finally { setPurchaseBusy(false); }
                  }}
                  onVoucher={async (code) => { const clean = await saveVoucherCode(code); setSavedVoucher(clean || null); }}
                  savedVoucher={savedVoucher}
                  deviceLimitReached={deviceLimitReached}
                />
              )}
              <DeviceConnect
                lang={lang}
                accent={config.accent}
                onRestore={async () => {
                  const result = await restorePurchases(config.entitlementId);
                  if (result.ok) {
                    setEntitled(true);
                    const check = await registerDevice();
                    setDevices(check.devices);
                    setThisDeviceId(check.thisDeviceId);
                    setDeviceLimitReached(!check.allowed);
                    return true;
                  }
                  if (result.error) setNotice(result.error);
                  return false;
                }}
              />
              {deviceLimitReached && devices.length > 0 ? (
                <View>
                  <Text style={[styles.section, { marginTop: 16 }]}>{LF("yourDevices", "Your devices")} ({devices.length}/{MAX_DEVICES})</Text>
                  <Text style={styles.dim}>{LF("devicesHint", "One purchase works on up to 5 devices. Remove an old device to free a slot — for example when you get a new phone.")}</Text>
                  {devices.map((d) => (
                    <View key={d.id} style={[styles.card, { backgroundColor: config.surface2, borderColor: config.border, marginTop: 8 }]}>
                      <Text style={styles.cardTitle}>{deviceLabel(d, thisDeviceId)}</Text>
                      <Pressable
                        style={[styles.secondary, { marginTop: 6 }]}
                        onPress={async () => {
                          const next = await removeDevice(d.id);
                          setDevices(next);
                          const check = await registerDevice();
                          setDevices(check.devices);
                          setThisDeviceId(check.thisDeviceId);
                          setDeviceLimitReached(!check.allowed);
                        }}
                      >
                        <Text style={styles.secondaryText}>{LF("removeDevice", "Remove this device")}</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              {!purchasesReady && !isPro ? (
                <Pressable style={[styles.primary, { backgroundColor: config.accent, marginTop: 12 }]} onPress={async () => { const n = { ...state, settings: { ...state.settings, previewUnlocked: !preview } }; setPreview(!preview); await persist(n); }}>
                  <Text style={styles.primaryText}>{preview ? "✓ Preview unlocked" : `${L("unlock")} (preview)`}</Text>
                </Pressable>
              ) : null}
              {!purchasesReady && !isPro ? <Text style={[styles.dim, { marginTop: 8 }]}>{L("previewNote")}</Text> : null}
            </View>
            <Text style={styles.section}>{L("reset")}</Text>
            {confirmReset ? (
              <Pressable style={[styles.primary, { backgroundColor: "#b91c1c" }]} onPress={async () => { await store.clear(); setState(emptyState()); setConfirmReset(false); }}>
                <Text style={styles.primaryText}>{L("resetConfirm")}</Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.primary, { backgroundColor: "#b91c1c" }]} onPress={() => setConfirmReset(true)}>
                <Text style={styles.primaryText}>{L("reset")}</Text>
              </Pressable>
            )}
            {savedMsg ? <Text style={styles.dim}>{savedMsg}</Text> : null}
            <Text style={[styles.dim, { marginTop: 20 }]}>{config.disclaimer}</Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.tabbar, { backgroundColor: config.surface, borderTopColor: config.border, paddingBottom: Math.max(insets.bottom, 8) }]}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <Pressable key={t.id} onPress={() => setTab(t.id)} style={styles.tabBtn} hitSlop={4}>
              <View style={[styles.tabIconWrap, active && { backgroundColor: config.accent + "1F" }]}>
                <Text style={styles.tabIcon}>{t.icon}</Text>
              </View>
              <Text style={[styles.tabLabel, active && { color: config.accent, fontWeight: "800" }]} numberOfLines={1} adjustsFontSizeToFit>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  page: { padding: 16, paddingBottom: 24 },
  // Premium header (web parity): logo + brand + streak, always visible.
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, backgroundColor: "transparent" },
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 8 },
  logoSmall: { width: 44, height: 44, borderRadius: 12 },
  brandTitle: { fontSize: 19, fontWeight: "800", color: "#0a2540", letterSpacing: 0.2 },
  brandSub: { fontSize: 12, color: "#4b5563", marginTop: 1 },
  streakBadge: { backgroundColor: "#fef3c7", borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  streakText: { fontSize: 13, fontWeight: "800", color: "#92400e" },
  notice: { marginHorizontal: 16, marginBottom: 8, backgroundColor: "#fef3c7", borderRadius: 12, padding: 12 },
  noticeText: { fontSize: 14, lineHeight: 20, color: "#92400e" },
  kicker: { fontSize: 12, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  killerCard: { borderRadius: 16, padding: 16, marginBottom: 12, marginTop: 12, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  killerIcon: { fontSize: 28 },
  killerTitle: { color: "#fff", fontSize: 18, fontWeight: "800", marginTop: 4 },
  killerSub: { color: "#ffffff", fontSize: 14, lineHeight: 20 },
  hero: { fontSize: 28, fontWeight: "800", marginVertical: 8, lineHeight: 34, color: "#0a2540" },
  section: { fontSize: 16, fontWeight: "800", marginTop: 18, marginBottom: 8, color: "#0a2540" },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 10, shadowColor: "#0a2540", shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardTitle: { fontSize: 16, fontWeight: "700", marginBottom: 4, color: "#0a2540" },
  body: { color: "#141310", fontSize: 15, lineHeight: 22, marginBottom: 6 },
  trap: { color: "#141310", fontSize: 14, lineHeight: 20, backgroundColor: "#f1ead9", padding: 8, borderRadius: 8, marginTop: 6 },
  dim: { fontSize: 14, color: "#4b5563", lineHeight: 20 },
  bigScore: { color: "#141310", fontSize: 48, fontWeight: "800" },
  resultTitle: { color: "#141310", fontSize: 22, fontWeight: "800", marginBottom: 8 },
  bar: { height: 8, backgroundColor: "#e2e8f0", borderRadius: 4, overflow: "hidden", marginVertical: 8 },
  barFill: { height: 8, borderRadius: 4 },
  tiles: { flexDirection: "row", gap: 8, marginTop: 12 },
  tile: { flex: 1, borderRadius: 12, padding: 10, alignItems: "center" },
  tileNum: { color: "#141310", fontSize: 22, fontWeight: "800" },
  // Premium buttons: min 52px tall, full-width, pill radius — same as web.
  primary: { minHeight: 52, justifyContent: "center", paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, alignItems: "center", marginTop: 12, shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  secondary: { minHeight: 52, justifyContent: "center", paddingHorizontal: 18, paddingVertical: 14, borderRadius: 26, alignItems: "center", marginTop: 10, borderWidth: 2, backgroundColor: "#fff" },
  secondaryText: { color: "#141310", fontSize: 16, fontWeight: "800" },
  input: { borderWidth: 1, borderColor: "#a89a7a", borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12, minHeight: 52, color: "#141310", backgroundColor: "#ffffff" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: "#e3dac6", backgroundColor: "#fff" },
  pillText: { color: "#141310", fontSize: 15, fontWeight: "600" },
  mono: { fontFamily: "monospace", fontSize: 14, marginBottom: 8 },
  chartImg: { width: "100%", height: 260, borderRadius: 12, marginBottom: 8, marginTop: 12 },
  qSmall: { color: "#141310", fontSize: 15, fontWeight: "700", lineHeight: 21, marginBottom: 6 },
  wrongAns: { color: "#b91c1c", fontSize: 14, marginBottom: 2 },
  rightAns: { color: "#177245", fontSize: 14, marginBottom: 6 },
  cite: { fontSize: 12, color: "#5b5648", fontFamily: "monospace" },
  stepRow: { flexDirection: "row", gap: 12, alignItems: "flex-start", borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 10 },
  stepNum: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  stepNumText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  // Bottom tab bar — in normal flow (never absolute), so it always sits
  // above the iPhone home indicator and the Android gesture bar, with the
  // real safe-area inset as its bottom padding. Active tab gets a soft
  // coloured pill behind the icon, like modern apps.
  tabbar: { flexDirection: "row", borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 4, shadowColor: "#0a2540", shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  tabBtn: { flex: 1, alignItems: "center", minHeight: 52, justifyContent: "flex-start", paddingHorizontal: 1 },
  tabIconWrap: { width: 44, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 10, color: "#4b5563", marginTop: 2, textAlign: "center" },
});
