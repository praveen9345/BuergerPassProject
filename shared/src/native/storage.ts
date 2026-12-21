// Local persistence for the native apps (AsyncStorage — fully offline).
// Same shapes as the web Spaces' server state, so progress logic is shared.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PerQuestionProgress } from "../types";
import { applyAnswer } from "../srs";

export interface SessionRecord {
  id: number;
  mode: string;
  topic: string;
  total: number;
  correct: number;
  durationSec: number;
  createdAt: string;
}

export interface AppState {
  progress: Record<string, PerQuestionProgress>;
  attempts: SessionRecord[];
  bookmarks: string[];
  mocks: { score: number; total: number; secondsUsed: number; createdAt: string }[];
  settings: Record<string, string | number | boolean>;
}

export function emptyState(): AppState {
  return { progress: {}, attempts: [], bookmarks: [], mocks: [], settings: {} };
}

export class Store {
  constructor(private key: string) {}

  async load(): Promise<AppState> {
    try {
      const raw = await AsyncStorage.getItem(this.key);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw) as AppState;
      return { ...emptyState(), ...parsed };
    } catch {
      return emptyState();
    }
  }

  async save(state: AppState): Promise<void> {
    await AsyncStorage.setItem(this.key, JSON.stringify(state));
  }

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(this.key);
  }

  /** Record one answered question (SRS progress) and return the new state. */
  recordAnswer(state: AppState, questionId: string, topic: string, correct: boolean): AppState {
    const prev = state.progress[questionId];
    const next = applyAnswer(prev, questionId, correct);
    return { ...state, progress: { ...state.progress, [questionId]: next } };
  }

  /** Save a finished session and return the new state. */
  saveSession(state: AppState, mode: string, topic: string, total: number, correct: number, durationSec: number): AppState {
    const rec: SessionRecord = {
      id: Date.now(), mode, topic, total, correct, durationSec,
      createdAt: new Date().toISOString(),
    };
    const attempts = [rec, ...state.attempts].slice(0, 60);
    const mocks = mode === "mock"
      ? [{ score: correct, total, secondsUsed: durationSec, createdAt: rec.createdAt }, ...state.mocks].slice(0, 30)
      : state.mocks;
    return { ...state, attempts, mocks };
  }

  toggleBookmark(state: AppState, questionId: string): AppState {
    const has = state.bookmarks.includes(questionId);
    const bookmarks = has ? state.bookmarks.filter((b) => b !== questionId) : [...state.bookmarks, questionId];
    const progress = { ...state.progress };
    if (progress[questionId]) progress[questionId] = { ...progress[questionId], bookmarked: !has };
    return { ...state, bookmarks, progress };
  }
}
