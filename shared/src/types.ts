// Shared question-bank types for BOTH apps. Banks differ per app; the
// shape is the same so practice / mock / SRS / progress code is shared.

export type Language = "de" | "en" | "uk" | "ar" | "tr" | "ru" | "es";

export interface Question {
  /** Stable id, e.g. "reg03" (Part 107) or "g1" (German). Never reuse. */
  id: string;
  /** Topic / section, e.g. "Regulations" or "Demokratie". */
  topic: string;
  /** Optional sub-group: ACS code (Part 107) or Bundesland (German). */
  code?: string;
  /** Exam-language question text. Always the exam language — never translated. */
  text: string;
  /** 3 choices (Part 107) or 4 choices (German). Order is shuffled at runtime. */
  choices: string[];
  /** Index into `choices` of the correct answer. */
  correct: number;
  /** One-sentence plain-language explanation. */
  explanation: string;
  /** Per-language explanations (BuergerPass: all 460 x 6 languages). */
  explanationByLang?: Record<string, string>;
  /** Source citation, e.g. "14 CFR §107.51(b)" or "BAMF catalogue 07.05.2025". */
  citation: string;
  /** True for chart-image / picture questions. */
  chart?: boolean;
  /** German app only: the Bundesland this state question belongs to. */
  state?: string;
}

export interface ExamConfig {
  /** Scored questions in a mock. */
  questionCount: number;
  /** Mock duration in minutes. */
  durationMin: number;
  /** Number correct needed to pass. */
  passMark: number;
  /** Weighted draw per topic, e.g. { Regulations: 29, Operations: 15, ... } */
  topicWeights: Record<string, number>;
}

export interface Attempt {
  questionId: string;
  correct: boolean;
  answeredAt: number; // epoch ms
}

export interface SessionResult {
  mode: "practice" | "drill" | "flashcards" | "mock";
  topic: string;
  total: number;
  correct: number;
  durationSec: number;
  answers: Attempt[];
}

export interface PerQuestionProgress {
  questionId: string;
  seen: number;
  correct: number;
  wrong: number;
  streak: number; // consecutive correct, drives SRS interval
  bookmarked: boolean;
  dueAt: number; // epoch ms — next SRS review
  lastAt: number;
}
