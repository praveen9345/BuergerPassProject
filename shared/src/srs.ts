// Spaced repetition — same intervals as the live Spaces.
// Correct: interval grows 1 → 3 → 7 → 16 → 35 days by consecutive streak.
// Wrong: streak resets to 0, review again tomorrow.

import type { PerQuestionProgress } from "./types";

export const SRS_INTERVALS_DAYS = [1, 3, 7, 16, 35] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export function nextDueAt(streakAfterAnswer: number, now = Date.now()): number {
  const idx = Math.min(Math.max(streakAfterAnswer - 1, 0), SRS_INTERVALS_DAYS.length - 1);
  return now + SRS_INTERVALS_DAYS[idx] * DAY_MS;
}

/** Apply one answer to per-question progress. Returns the updated record. */
export function applyAnswer(
  prev: PerQuestionProgress | undefined,
  questionId: string,
  correct: boolean,
  now = Date.now(),
): PerQuestionProgress {
  const streak = correct ? (prev?.streak ?? 0) + 1 : 0;
  return {
    questionId,
    seen: (prev?.seen ?? 0) + 1,
    correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
    wrong: (prev?.wrong ?? 0) + (correct ? 0 : 1),
    streak,
    bookmarked: prev?.bookmarked ?? false,
    dueAt: correct ? nextDueAt(streak, now) : now + DAY_MS,
    lastAt: now,
  };
}

/** Questions due for review now, oldest first. */
export function dueQuestions(progress: readonly PerQuestionProgress[], now = Date.now()): PerQuestionProgress[] {
  return progress.filter((p) => p.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
}
