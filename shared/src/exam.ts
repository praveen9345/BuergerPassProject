// Shared exam logic: weighted mock draw, shuffling, scoring, readiness.
// Pure functions — no storage, no network — so iOS, Android and web share them.

import type { ExamConfig, Question, SessionResult } from "./types";

export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Draw a mock honouring topic weights. Falls back gracefully if a topic is short. */
export function drawMock(bank: readonly Question[], config: ExamConfig): Question[] {
  const picked: Question[] = [];
  const byTopic = new Map<string, Question[]>();
  for (const q of bank) {
    const list = byTopic.get(q.topic) ?? [];
    list.push(q);
    byTopic.set(q.topic, list);
  }
  for (const [topic, count] of Object.entries(config.topicWeights)) {
    const pool = shuffle(byTopic.get(topic) ?? []);
    picked.push(...pool.slice(0, count));
  }
  // Top up from any topic if weights did not fill the mock.
  if (picked.length < config.questionCount) {
    const rest = shuffle(bank.filter((q) => !picked.includes(q)));
    picked.push(...rest.slice(0, config.questionCount - picked.length));
  }
  return shuffle(picked).slice(0, config.questionCount);
}

export function scoreSession(answers: readonly { correct: boolean }[]): { correct: number; total: number; pct: number } {
  const correct = answers.filter((a) => a.correct).length;
  const total = answers.length;
  return { correct, total, pct: total === 0 ? 0 : Math.round((correct / total) * 100) };
}

export function passedMock(result: SessionResult, config: ExamConfig): boolean {
  return result.correct >= config.passMark;
}

/**
 * Readiness 0–100, same formula as the German Space:
 * seen 45% + mastered-twice 35% + best mock 20%.
 * Part 107 uses the same weights with its own bank size / mock total.
 */
export function readiness(opts: {
  seen: number;
  bankSize: number;
  masteredTwice: number;
  bestMockCorrect: number;
  mockTotal: number;
}): number {
  const { seen, bankSize, masteredTwice, bestMockCorrect, mockTotal } = opts;
  if (bankSize <= 0 || mockTotal <= 0) return 0;
  return Math.min(
    100,
    Math.round((seen / bankSize) * 45 + (masteredTwice / bankSize) * 35 + (bestMockCorrect / mockTotal) * 20),
  );
}
