// Quiz engine shared by both native apps: practice (immediate feedback),
// timed mock (palette + countdown + submit guard), flashcards (self-graded).
// Choice order is shuffled per question at quiz start; the correct answer
// is tracked by index, never by position.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export interface QuizQuestion {
  id: string;
  topic: string;
  text: string;
  choices: string[];
  correct: number;
  explanation?: string;
  explanationByLang?: Record<string, string>;
  citation?: string;
  chart?: boolean;
  picture?: boolean;
  state?: string;
  /** Image shown above the question (picture questions with a stem image). */
  stemImage?: any;
  /** Images for the answer options, indexed by ORIGINAL choice index
   * (parallel to choices). Used by BuergerPass picture questions whose
   * answers are images ("Bild 1–4"). */
  optionImages?: any[];
}

export interface QuizAnswer {
  questionId: string;
  topic: string;
  correct: boolean;
  /** False when the question was never picked (practice exit / mock blank). */
  answered?: boolean;
}

export interface QuizResult {
  correct: number;
  total: number;
  durationSec: number;
  answers: QuizAnswer[];
}

interface QuizProps {
  questions: QuizQuestion[];
  mode: "practice" | "mock" | "flashcards";
  title: string;
  timeLimitSec?: number;
  accent: string;
  labels: Record<string, string>;
  renderExtra?: (q: QuizQuestion) => React.ReactNode;
  lang?: string;
  explain?: (q: QuizQuestion) => { explanation: string; translation: string; keyword: string } | null;
  onFinish: (r: QuizResult) => void;
  onExit: () => void;
  /** Called once per question in practice/flashcards when first answered,
   * so progress counts immediately — exiting a long Learn topic early
   * must not lose the answers already given (Sauce Labs finding). */
  onAnswer?: (a: QuizAnswer) => void;
}

function shuffleChoices(q: QuizQuestion): { order: number[]; q: QuizQuestion } {
  const order = q.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { order, q };
}

export function Quiz({ questions, mode, title, timeLimitSec, accent, labels, lang, renderExtra, explain, onFinish, onExit, onAnswer }: QuizProps) {
  const prepared = useMemo(() => questions.map(shuffleChoices), [questions]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [flashRevealed, setFlashRevealed] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(timeLimitSec ?? 0);
  const startRef = useRef(Date.now());
  const finishedRef = useRef(false);

  const cur = prepared[idx];
  const isMock = mode === "mock";

  useEffect(() => {
    if (!isMock || !timeLimitSec) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          finish();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMock]);

  const answers: QuizAnswer[] = prepared.map((p, i) => {
    const pick = picked[i];
    return {
      questionId: p.q.id,
      topic: p.q.topic,
      correct: pick !== undefined && pick >= 0 && p.order[pick] === p.q.correct,
      answered: pick !== undefined,
    };
  });
  const answeredCount = Object.keys(picked).length;

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const correct = answers.filter((a) => a.correct).length;
    onFinish({ correct, total: prepared.length, durationSec: Math.round((Date.now() - startRef.current) / 1000), answers });
  }

  const reportedRef = useRef<Set<number>>(new Set());
  function reportAnswer(at: number, correct: boolean) {
    if (isMock || reportedRef.current.has(at)) return;
    reportedRef.current.add(at);
    const q = prepared[at].q;
    onAnswer?.({ questionId: q.id, topic: q.topic, correct, answered: true });
  }
  function pick(i: number) {
    if (mode === "flashcards") return;
    if (isMock) {
      setPicked((p) => ({ ...p, [idx]: i }));
    } else {
      if (picked[idx] === undefined) reportAnswer(idx, cur.order[i] === cur.q.correct);
      setPicked((p) => ({ ...p, [idx]: i }));
      setRevealed((r) => ({ ...r, [idx]: true }));
    }
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const L = (k: string, fb: string) => labels[k] ?? fb;
  const letters = ["A", "B", "C", "D", "E"];

  // v1.0.1: never a blank screen — an empty quiz explains itself and lets
  // the user go back. (Trainer also guards this, this is the second line.)
  if (!cur) {
    return (
      <View style={styles.wrap}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onExit} accessibilityLabel={L("exit", "Exit")}>
            <Text style={styles.exit}>✕</Text>
          </Pressable>
        </View>
        <View style={styles.bodyInner}>
          <Text style={styles.qtext}>Nothing to show here yet.</Text>
          <Text style={styles.recall}>Answer some questions first, then come back — this screen will fill up.</Text>
          <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={onExit}>
            <Text style={styles.primaryText}>Back</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  const q = cur.q;
  const pickIdx = picked[idx];
  const isRevealed = !!revealed[idx];
  const pickedCorrect = pickIdx !== undefined && cur.order[pickIdx] === q.correct;
  const expl = explain ? explain(q) : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Pressable onPress={onExit} accessibilityLabel={L("exit", "Exit")}>
          <Text style={styles.exit}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.meta}>
        <Text style={styles.metaText}>{L("question", "Question")} {idx + 1} {L("of", "of")} {prepared.length}</Text>
        {isMock && timeLimitSec ? (
          <Text style={[styles.timer, secondsLeft < 300 && styles.timerLow]}>⏱ {fmt(secondsLeft)}</Text>
        ) : null}
        <Text style={styles.metaText}>{L("answered", "Answered")}: {answeredCount}/{prepared.length}</Text>
      </View>
      {isMock ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.palette}>
          {prepared.map((p, i) => (
            <Pressable
              key={p.q.id}
              onPress={() => setIdx(i)}
              style={[styles.palBtn, i === idx && { backgroundColor: accent }, picked[i] !== undefined && styles.palAnswered]}
            >
              <Text style={[styles.palText, i === idx && styles.palTextActive]}>{i + 1}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.progressBar}><View style={[styles.progressFill, { width: `${Math.round(((idx + 1) / prepared.length) * 100)}%`, backgroundColor: accent }]} /></View>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyInner}>
        <Text style={styles.topic}>{q.topic}{q.state ? ` · ${q.state}` : ""}{q.picture ? " · 🖼️" : ""}{q.chart ? " · 🗺️" : ""}</Text>
        {renderExtra ? renderExtra(q) : null}
        {mode === "flashcards" && !flashRevealed ? (
          <View>
            <Text style={styles.qtext}>{q.text}</Text>
            <Text style={styles.recall}>{L("recallPrompt", "Try to recall the answer, then reveal it.")}</Text>
            <Pressable style={[styles.primary, { backgroundColor: accent }]} onPress={() => setFlashRevealed(true)}>
              <Text style={styles.primaryText}>{L("reveal", "Reveal")}</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            <Text style={styles.qtext}>{q.text}</Text>
            {q.stemImage ? <Image source={q.stemImage} style={styles.stemImg} resizeMode="contain" /> : null}
            {cur.order.map((origIdx, i) => {
              const isCorrectChoice = origIdx === q.correct;
              const isPicked = pickIdx === i;
              const optImg = q.optionImages?.[origIdx];
              // "Bild 1–4" / "1–4" labels are meaningless without the image;
              // the letter (A–D) identifies the option, so hide the label.
              const hideLabel = !!optImg && /^(Bild \d|\d)$/.test(q.choices[origIdx].trim());
              let bg = "#fff";
              if (isRevealed && isCorrectChoice) bg = "#e2f2e7";
              else if (isRevealed && isPicked && !isCorrectChoice) bg = "#fbe7ea";
              else if (isPicked) bg = "#efe8d8";
              return (
                <Pressable key={i} onPress={() => pick(i)} style={[styles.choice, { backgroundColor: bg }]} disabled={isRevealed && !isMock}>
                  <View style={styles.letter}><Text style={styles.letterText}>{letters[i]}</Text></View>
                  {optImg ? <Image source={optImg} style={styles.choiceImg} resizeMode="contain" /> : null}
                  {hideLabel ? null : <Text style={styles.choiceText}>{q.choices[origIdx]}</Text>}
                  {isRevealed && isCorrectChoice ? <Text style={styles.mark}>✓</Text> : null}
                  {isRevealed && isPicked && !isCorrectChoice ? <Text style={styles.mark}>✗</Text> : null}
                </Pressable>
              );
            })}
            {isRevealed || (mode === "flashcards" && flashRevealed) ? (
              <View style={styles.feedback}>
                <Text style={styles.feedbackTitle}>{pickedCorrect || mode === "flashcards" ? L("right", "Correct!") : L("wrong", "Not quite.")}</Text>
                {(q.explanationByLang?.[lang ?? "de"] ?? q.explanation) ? <Text style={styles.expl}>{q.explanationByLang?.[lang ?? "de"] ?? q.explanation}</Text> : null}
                {expl ? (
                  <View>
                    <Text style={styles.expl}>{expl.explanation}</Text>
                    <Text style={styles.explDim}>{expl.translation}</Text>
                    <Text style={styles.explDim}>{L("keyword", "Keyword")}: {expl.keyword}</Text>
                  </View>
                ) : null}
                {q.citation ? <Text style={styles.cite}>{q.citation}</Text> : null}
                {mode === "flashcards" ? (
                  <View style={styles.gradeRow}>
                    <Pressable style={[styles.gradeBtn, { backgroundColor: "#177245" }]} onPress={() => { reportAnswer(idx, true); setPicked((p) => ({ ...p, [idx]: cur.order.indexOf(q.correct) })); next(); }}>
                      <Text style={styles.primaryText}>{L("knewIt", "I knew it")}</Text>
                    </Pressable>
                    <Pressable style={[styles.gradeBtn, { backgroundColor: "#b91c1c" }]} onPress={() => { reportAnswer(idx, false); setPicked((p) => ({ ...p, [idx]: -1 })); next(); }}>
                      <Text style={styles.primaryText}>{L("stillLearning", "Still learning")}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Pressable style={styles.navBtn} onPress={() => { setIdx(Math.max(0, idx - 1)); setFlashRevealed(false); }} disabled={idx === 0}>
          <Text style={styles.navText}>← {L("back", "Back")}</Text>
        </Pressable>
        {idx < prepared.length - 1 ? (
          <Pressable style={[styles.primary, { backgroundColor: accent, flex: 1 }]} onPress={() => { setIdx(idx + 1); setFlashRevealed(false); }}>
            <Text style={styles.primaryText}>{L("next", "Next")} →</Text>
          </Pressable>
        ) : confirmSubmit || isMock ? (
          <Pressable
            style={[styles.primary, { backgroundColor: isMock ? "#b91c1c" : accent, flex: 1 }]}
            onPress={() => {
              if (isMock && !confirmSubmit && answeredCount < prepared.length) { setConfirmSubmit(true); return; }
              finish();
            }}
          >
            <Text style={styles.primaryText}>
              {isMock ? (confirmSubmit ? L("yesSubmit", "Submit anyway") : L("submit", "Submit")) : L("finish", "Finish")}
            </Text>
          </Pressable>
        ) : (
          <Pressable style={[styles.primary, { backgroundColor: accent, flex: 1 }]} onPress={finish}>
            <Text style={styles.primaryText}>{L("finish", "Finish")}</Text>
          </Pressable>
        )}
      </View>
      {confirmSubmit && isMock ? (
        <Text style={styles.warn}>{L("unanswered", "Some questions are unanswered")}: {prepared.length - answeredCount}. {L("submitAnyway", "Submit anyway?")}</Text>
      ) : null}
    </View>
  );

  function next() {
    if (idx < prepared.length - 1) { setIdx(idx + 1); setFlashRevealed(false); }
    else finish();
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#f8fafc" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, paddingBottom: 4 },
  title: { fontSize: 18, fontWeight: "800" },
  exit: { fontSize: 20, padding: 8 },
  meta: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  metaText: { fontSize: 13, color: "#5b5648" },
  timer: { fontSize: 14, fontWeight: "700", fontFamily: "monospace" },
  timerLow: { color: "#b91c1c" },
  palette: { maxHeight: 44, paddingHorizontal: 12 },
  palBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#efe8d8", alignItems: "center", justifyContent: "center", marginRight: 6 },
  palAnswered: { backgroundColor: "#d9e8dc" },
  palText: { color: "#141310", fontWeight: "700" },
  palTextActive: { color: "#fff" },
  progressBar: { height: 6, backgroundColor: "#e2e8f0", marginHorizontal: 16, borderRadius: 3, overflow: "hidden", marginBottom: 4 },
  progressFill: { height: 6, borderRadius: 3 },
  body: { color: "#141310", flex: 1 },
  bodyInner: { padding: 16, paddingBottom: 24 },
  topic: { fontSize: 12, fontWeight: "700", color: "#5b5648", textTransform: "uppercase", marginBottom: 8 },
  qtext: { color: "#141310", fontSize: 20, fontWeight: "700", lineHeight: 28, marginBottom: 16 },
  stemImg: { width: "100%", height: 240, borderRadius: 12, marginBottom: 14, backgroundColor: "#fff" },
  choiceImg: { width: 110, height: 110, borderRadius: 8, flex: 1 },
  recall: { fontSize: 15, color: "#5b5648", marginBottom: 16 },
  choice: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 16, padding: 14, marginBottom: 10, minHeight: 56, backgroundColor: "#fff", shadowColor: "#0a2540", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  letter: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#efe8d8", alignItems: "center", justifyContent: "center", marginRight: 12 },
  letterText: { color: "#141310", fontWeight: "800" },
  choiceText: { color: "#141310", flex: 1, fontSize: 16, lineHeight: 22 },
  mark: { fontSize: 18, fontWeight: "800", marginLeft: 8 },
  feedback: { marginTop: 8, padding: 16, backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: "#e2e8f0", shadowColor: "#0a2540", shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  feedbackTitle: { color: "#141310", fontSize: 16, fontWeight: "800", marginBottom: 6 },
  expl: { color: "#141310", fontSize: 15, lineHeight: 22, marginBottom: 6 },
  explDim: { fontSize: 14, lineHeight: 20, color: "#5b5648", marginBottom: 6 },
  cite: { fontSize: 12, color: "#5b5648", fontFamily: "monospace" },
  gradeRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  gradeBtn: { flex: 1, padding: 12, borderRadius: 12, alignItems: "center" },
  footer: { flexDirection: "row", gap: 10, padding: 16, paddingTop: 8 },
  navBtn: { minHeight: 52, justifyContent: "center", padding: 14 },
  navText: { fontSize: 16, fontWeight: "700" },
  primary: { minHeight: 52, justifyContent: "center", padding: 14, borderRadius: 26, alignItems: "center" },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  warn: { textAlign: "center", color: "#b91c1c", paddingBottom: 12, paddingHorizontal: 16 },
});
