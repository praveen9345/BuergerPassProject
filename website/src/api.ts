// Static Cloudflare Pages version of the German Citizenship Test Trainer API.
// Same method names and response shapes as the Space server actions
// (server/src/actions.ts), but all state lives in localStorage on the
// learner's device — there is no server and no POST ./actions on Pages.
// Progress, mocks, bookmarks and the Lifetime preview unlock therefore work
// offline and per-device; they do not sync across devices.
//
// Per-question explanations: real explanations exist for ALL 460
// questions in all 6 languages (src/data/explanations.ts, completed
// 29 Dec 2026), shown in QuestionCard, plus the German memory keyword.
import { BUILD_DATE, CATALOGUE_NOTE, CATALOGUE_STAND } from "./buildInfo";

export type Lang = "de" | "en" | "uk" | "ar" | "tr" | "ru";

export interface AttemptSummary {
  questionId: string; correct: number; wrong: number; lastCorrect: boolean; streak: number;
}
export interface MockResult {
  id: number; score: number; total: number; secondsUsed: number;
  bundesland: string; breakdown: string; createdAt: string;
}
export interface ChecklistItem { key: string; done: boolean }
export interface CatalogueStatus { stand: string; checkedAt: string | null; note: string }
export interface State {
  bundesland: string; language: string; examDate: string | null;
  onboarded: boolean; unlocked: boolean;
  paidEmail: string | null; deviceId: string | null;
  attempts: AttemptSummary[]; bookmarks: string[]; mocks: MockResult[];
  checklist: ChecklistItem[]; catalogue: CatalogueStatus; totalAttempts: number;
}

const KEY = "german-static-v1:state";
const LANGS = ["de", "en", "uk", "ar", "tr", "ru"] as const;

interface RawAttempt { questionId: string; correct: boolean; mode: string; at: number }
interface Stored {
  bundesland: string; language: Lang; examDate: string | null;
  onboarded: boolean; unlocked: boolean;
  paidEmail: string | null; deviceId: string | null;
  attempts: RawAttempt[]; bookmarks: string[];
  mocks: MockResult[]; checklist: ChecklistItem[]; nextMockId: number;
}

function defaults(): Stored {
  return {
    bundesland: "Berlin", language: "de", examDate: null,
    onboarded: false, unlocked: false,
    paidEmail: null, deviceId: null,
    attempts: [], bookmarks: [], mocks: [], checklist: [], nextMockId: 1,
  };
}

function load(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw) as Partial<Stored>;
    const d = defaults();
    return {
      ...d, ...parsed,
      language: (parsed.language && (LANGS as readonly string[]).includes(parsed.language)) ? parsed.language : d.language,
      paidEmail: typeof parsed.paidEmail === "string" ? parsed.paidEmail : null,
      deviceId: typeof parsed.deviceId === "string" ? parsed.deviceId : null,
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mocks: Array.isArray(parsed.mocks) ? parsed.mocks : [],
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      nextMockId: typeof parsed.nextMockId === "number" ? parsed.nextMockId : 1,
    };
  } catch {
    return defaults();
  }
}

function save(s: Stored) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full/blocked: keep in-memory only */ }
}

function catalogue(): CatalogueStatus {
  return {
    stand: CATALOGUE_STAND,
    checkedAt: new Date(`${BUILD_DATE}T12:00:00Z`).toISOString(),
    note: CATALOGUE_NOTE,
  };
}

// Same per-question summary derivation as the server action: attempts are
// replayed in insertion order, with the streak rule (a correct answer after
// a correct answer extends the streak; the very first correct answer starts
// a streak of 1).
function summarise(attempts: RawAttempt[]): AttemptSummary[] {
  const map = new Map<string, AttemptSummary>();
  for (const a of attempts) {
    const cur = map.get(a.questionId) ?? { questionId: a.questionId, correct: 0, wrong: 0, lastCorrect: false, streak: 0 };
    if (a.correct) {
      cur.correct++;
      cur.streak = cur.lastCorrect || cur.correct + cur.wrong === 1 ? cur.streak + 1 : 1;
      cur.lastCorrect = true;
    } else {
      cur.wrong++;
      cur.streak = 0;
      cur.lastCorrect = false;
    }
    map.set(a.questionId, cur);
  }
  return [...map.values()];
}

const GERMAN_STOP = new Set([
  "Deutschland", "Deutschen", "Deutsche", "Was", "Wer", "Wie", "Wann", "Welche", "Welcher",
  "Welches", "Welchen", "Eine", "Einer", "Einem", "Einen", "Eines", "Die", "Der", "Das",
  "Den", "Dem", "Und", "Oder", "Nicht", "Kein", "Keine", "Keiner", "Ist", "Sind", "Wird",
  "Werden", "Von", "Mit", "Für", "Zum", "Zur", "Bei", "Nach", "Vor", "Über", "Unter",
  "Durch", "Auch", "Nur", "Als", "Am", "Im", "In", "Zu", "Es", "Er", "Sie", "Man", "Ein",
  "Seit", "Bis", "Ab", "An", "Auf", "Aus", "Um", "Jahr", "Jahre", "Jahren", "Menschen",
]);

// Honest memory keyword: up to 3 capitalised German content words (nouns)
// from the question and the correct answer, in order of appearance.
// This is a learning aid (Merkwort), NOT an explanation.
export function keywordFor(question: string, correct: string): string {
  const words = `${question} ${correct}`.match(/[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*/g) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (w.length < 4) continue;
    if (!/^[A-ZÄÖÜ]/.test(w)) continue;
    if (GERMAN_STOP.has(w)) continue;
    const key = w.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(w);
    if (out.length === 3) break;
  }
  if (out.length) return out.join(", ");
  return correct.replace(/[.…]+$/, "").split(/\s+/).slice(0, 3).join(" ");
}

export const api = {
  async getState(_args: Record<string, never>): Promise<State> {
    const s = load();
    return {
      bundesland: s.bundesland, language: s.language, examDate: s.examDate,
      onboarded: s.onboarded, unlocked: s.unlocked,
      paidEmail: s.paidEmail, deviceId: s.deviceId,
      attempts: summarise(s.attempts),
      bookmarks: s.bookmarks,
      mocks: [...s.mocks].sort((a, b) => b.id - a.id).slice(0, 30),
      checklist: s.checklist,
      catalogue: catalogue(),
      totalAttempts: s.attempts.length,
    };
  },

  async saveSettings(args: { bundesland: string; language: Lang; examDate: string | null; onboarded: boolean }): Promise<{ ok: boolean }> {
    const s = load();
    s.bundesland = args.bundesland;
    s.language = args.language;
    s.examDate = args.examDate;
    s.onboarded = args.onboarded;
    save(s);
    return { ok: true };
  },

  async setUnlocked(args: { unlocked: boolean }): Promise<{ ok: boolean; unlocked: boolean }> {
    const s = load();
    s.unlocked = args.unlocked;
    save(s);
    return { ok: true, unlocked: args.unlocked };
  },

  // Mollie paid purchase: which email paid, and this device's id
  // (5-device limit). Stored alongside the preview unlock; old states
  // without these fields load as null (see load()).
  async setPaidEmail(args: { email: string | null }): Promise<{ ok: boolean }> {
    const s = load();
    s.paidEmail = args.email;
    save(s);
    return { ok: true };
  },

  async setDeviceId(args: { deviceId: string }): Promise<{ ok: boolean }> {
    const s = load();
    s.deviceId = args.deviceId;
    save(s);
    return { ok: true };
  },

  async recordAttempt(args: { questionId: string; correct: boolean; mode: string }): Promise<{ ok: boolean }> {
    const s = load();
    s.attempts.push({ questionId: args.questionId, correct: args.correct, mode: args.mode, at: Date.now() });
    save(s);
    return { ok: true };
  },

  async toggleBookmark(args: { questionId: string; bookmarked: boolean }): Promise<{ ok: boolean }> {
    const s = load();
    if (args.bookmarked) {
      if (!s.bookmarks.includes(args.questionId)) s.bookmarks.push(args.questionId);
    } else {
      s.bookmarks = s.bookmarks.filter((id) => id !== args.questionId);
    }
    save(s);
    return { ok: true };
  },

  async saveMock(args: { score: number; secondsUsed: number; bundesland: string; breakdown: string }): Promise<{ ok: boolean }> {
    const s = load();
    s.mocks.push({
      id: s.nextMockId++, score: args.score, total: 33,
      secondsUsed: args.secondsUsed, bundesland: args.bundesland,
      breakdown: args.breakdown, createdAt: new Date().toISOString(),
    });
    save(s);
    return { ok: true };
  },

  // Defensive quality: never lose progress — export / restore the whole
  // local state (attempts, bookmarks, mocks, checklist, settings) as JSON.
  async exportData(_args: Record<string, never>): Promise<{ json: string }> {
    return { json: JSON.stringify(load()) };
  },
  async importData(args: { json: string }): Promise<{ ok: boolean }> {
    try {
      const parsed = JSON.parse(args.json) as Partial<Stored>;
      if (!parsed || !Array.isArray(parsed.attempts) || !Array.isArray(parsed.bookmarks) || !Array.isArray(parsed.mocks)) return { ok: false };
      const d = defaults();
      const next: Stored = {
        ...d, ...parsed,
        language: (parsed.language && (LANGS as readonly string[]).includes(parsed.language)) ? parsed.language : d.language,
      };
      save(next);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  },

  async setChecklist(args: { key: string; done: boolean }): Promise<{ ok: boolean }> {
    const s = load();
    const existing = s.checklist.find((c) => c.key === args.key);
    if (existing) existing.done = args.done;
    else s.checklist.push({ key: args.key, done: args.done });
    save(s);
    return { ok: true };
  },

  async resetProgress(_args: Record<string, never>): Promise<{ ok: boolean }> {
    const s = load();
    s.attempts = [];
    s.bookmarks = [];
    s.mocks = [];
    save(s);
    return { ok: true };
  },

  // Static build: no live BAMF check is possible from a Pages site without a
  // server, so the baked build-time catalogue status is returned.
  async refreshCatalogue(_args: Record<string, never>): Promise<{ stand: string; changed: boolean; note: string }> {
    return { stand: CATALOGUE_STAND, changed: false, note: "Katalog unverändert (Stand 07.05.2025)" };
  },
};
