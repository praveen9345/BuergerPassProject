import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, keywordFor } from "./api";
import * as pay from "./pay";
// Code-split heavy screens: not in the initial bundle (perf audit 29 Dec 2026).
const ReadyCheck = lazy(() => import("./ReadyCheck"));
const PictureCoach = lazy(() => import("./PictureCoach"));
import { getPicture } from "./pictures";
import { LANGS, STATES, STR, type Dict, type Lang } from "./i18n";
import rawQuestions from "./data/questions.json";
import { GUIDE, BAMF_PAGE_URL, resultWindow } from "./guide";
import logo from "./assets/logo.webp";

type Q = { id: string; n: number; section: string; state: string | null; topic: string; text: string; options: string[]; correct: number; picture: boolean };
const QUESTIONS = rawQuestions as unknown as Q[];
const CATALOGUE_URL = "https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf";
const TESTCENTER_URL = "https://oet.bamf.de/ords/oetut/f?p=514:1";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i] as T; a[i] = a[j] as T; a[j] = t;
  }
  return a;
}
type SessionQ = { q: Q; order: number[] };
const makeSession = (qs: Q[]): SessionQ[] => qs.map((q) => ({ q, order: shuffle([0, 1, 2, 3]) }));

type Tab = "start" | "learn" | "exam" | "progress" | "info" | "check" | "coach";

// Explanations 460 x 6 languages are lazy-loaded per language (one small
// chunk, cached) so first paint never ships all 2,760 texts.
const explCache = new Map<string, Record<string, string>>();
async function loadExplanations(lang: string): Promise<Record<string, string>> {
  const hit = explCache.get(lang);
  if (hit) return hit;
  const mod = await import(`./data/expl/${lang}.json`);
  const data = (mod as { default: Record<string, string> }).default;
  explCache.set(lang, data);
  return data;
}
function useExplanation(id: string, lang: string, active: boolean): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    loadExplanations(lang).then((d) => { if (alive) setText(d[id] ?? null); }).catch(() => undefined);
    return () => { alive = false; };
  }, [id, lang, active]);
  return text;
}

export function App() {
  const queryClient = useQueryClient();
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const data = state.data;
  const [tab, setTab] = useState<Tab>("start");
  const [langOverride, setLangOverride] = useState<Lang | null>(null);
  const lang: Lang = langOverride ?? ((data?.language as Lang) ?? "de");
  const t = STR[lang];
  const bundesland = data?.bundesland ?? "Berlin";
  const rtl = LANGS.find((l) => l.code === lang)?.rtl;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const saveSettings = useMutation({ mutationFn: (a: { bundesland: string; language: Lang; examDate: string | null; onboarded: boolean }) => api.saveSettings(a), onSettled: invalidate });
  const record = useMutation({ mutationFn: (a: { questionId: string; correct: boolean; mode: string }) => api.recordAttempt(a), onSettled: invalidate });
  const bookmarkMut = useMutation({ mutationFn: (a: { questionId: string; bookmarked: boolean }) => api.toggleBookmark(a), onSettled: invalidate });
  const saveMock = useMutation({ mutationFn: (a: { score: number; secondsUsed: number; bundesland: string; breakdown: string }) => api.saveMock(a), onSettled: invalidate });
  const checklistMut = useMutation({ mutationFn: (a: { key: string; done: boolean }) => api.setChecklist(a), onSettled: invalidate });
  const resetMut = useMutation({ mutationFn: () => api.resetProgress({}), onSettled: invalidate });
  const refreshMut = useMutation({ mutationFn: () => api.refreshCatalogue({}), onSettled: invalidate });
  const unlockMut = useMutation({ mutationFn: (unlocked: boolean) => api.setUnlocked({ unlocked }), onSettled: invalidate });

  const my310 = useMemo(() => QUESTIONS.filter((q) => q.section === "general" || q.state === bundesland), [bundesland]);
  const attemptMap = useMemo(() => new Map((data?.attempts ?? []).map((a) => [a.questionId, a])), [data]);
  const seen = my310.filter((q) => attemptMap.has(q.id)).length;
  const mastered = my310.filter((q) => (attemptMap.get(q.id)?.streak ?? 0) >= 2).length;
  const mistakeIds = my310.filter((q) => { const a = attemptMap.get(q.id); return a && !a.lastCorrect; }).map((q) => q.id);
  const bestMock = data?.mocks.length ? Math.max(...data.mocks.map((m) => m.score)) : null;
  const readiness = Math.round(Math.min(100, (seen / 310) * 45 + (mastered / 310) * 35 + (bestMock ? (bestMock / 33) * 20 : 0)));

  // --- learn session ---
  const [session, setSession] = useState<SessionQ[] | null>(null);
  const [sessionLabel, setSessionLabel] = useState("");
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [sessionRight, setSessionRight] = useState(0);
  const [search, setSearch] = useState("");
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [backupMsg, setBackupMsg] = useState("");
  const [payNotice, setPayNotice] = useState("");
  // Return from Mollie checkout (?paid=1&payment=tr_...): verify with the
  // server (which re-checks the payment with Mollie) and only then unlock.
  const payReturnHandled = useRef(false);
  useEffect(() => {
    if (payReturnHandled.current) return;
    payReturnHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") !== "1") return;
    const paymentId = params.get("payment");
    const deviceId = pay.getDeviceId();
    void api.setDeviceId({ deviceId });
    pay.verifyReturn(paymentId, deviceId).then(async (r) => {
      if (r.paid && r.email) {
        await api.setPaidEmail({ email: r.email });
        pay.setPaidEmail(r.email);
        unlockMut.mutate(true);
        setPayNotice(r.deviceLimit ? t.deviceLimit : t.paySuccess);
      } else if (paymentId) {
        setPayNotice(t.payCanceled);
      }
      const url = new URL(window.location.href);
      url.searchParams.delete("paid");
      url.searchParams.delete("payment");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    }).catch(() => setPayNotice(t.payFailed));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const exportBackup = async () => {
    const { json } = await api.exportData({});
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "buergerpass-backup.json"; a.click();
    URL.revokeObjectURL(url);
    setBackupMsg(t.backupSaved);
  };
  const importBackup = async (file: File) => {
    const text = await file.text();
    const r = await api.importData({ json: text });
    setBackupMsg(r.ok ? t.backupRestored : t.backupError);
    if (r.ok) invalidate();
  };

  // Free tier: all 310 questions for your Bundesland are free.
  // Only unlimited mocks are Lifetime (1 mock per day free).
  const startSession = (qs: Q[], label: string, _force = false) => {
    if (!qs.length) return;
    setSession(makeSession(qs)); setSessionLabel(label); setIdx(0); setPicked(null); setSessionRight(0); setTab("learn");
  };
  const unseenFirst = (qs: Q[]) => [...qs].sort((a, b) => (attemptMap.has(a.id) ? 1 : 0) - (attemptMap.has(b.id) ? 1 : 0));

  // --- mock ---
  const [mock, setMock] = useState<SessionQ[] | null>(null);
  const [mockAnswers, setMockAnswers] = useState<(number | null)[]>([]);
  const [mockIdx, setMockIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(3600);
  const [mockResult, setMockResult] = useState<null | {
    score: number; breakdown: Record<string, { right: number; total: number }>;
    wrong: { q: Q; pickedText: string | null }[];
  }>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const mockStart = useRef(0);
  const mockDeadline = useRef(0);
  const mockFinished = useRef(false);

  useEffect(() => {
    if (!mock || mockResult) return;
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((mockDeadline.current - Date.now()) / 1000)));
    tick();
    const iv = setInterval(tick, 500);
    return () => clearInterval(iv);
  }, [mock, mockResult]);
  useEffect(() => { if (mock && !mockResult && secondsLeft === 0) finishMock(); }, [secondsLeft]); // eslint-disable-line

  const startMock = () => {
    // Free tier: 1 mock per day. Unlimited mocks are Lifetime.
    const usedToday = (data?.mocks ?? []).some((m) => new Date(m.createdAt).toDateString() === new Date().toDateString());
    if (data && !data.unlocked && usedToday) { setPaywallOpen(true); return; }
    const general = shuffle(QUESTIONS.filter((q) => q.section === "general")).slice(0, 30);
    const stateQs = shuffle(QUESTIONS.filter((q) => q.state === bundesland)).slice(0, 3);
    const qs = shuffle([...general, ...stateQs]);
    setMock(makeSession(qs)); setMockAnswers(qs.map(() => null)); setMockIdx(0);
    setSecondsLeft(3600); setMockResult(null); setConfirmSubmit(false);
    mockStart.current = Date.now(); mockDeadline.current = Date.now() + 3600_000;
    mockFinished.current = false; setTab("exam");
  };
  function finishMock() {
    if (!mock || mockResult || mockFinished.current) return;
    mockFinished.current = true;
    let score = 0;
    const breakdown: Record<string, { right: number; total: number }> = {};
    const wrong: { q: Q; pickedText: string | null }[] = [];
    mock.forEach((sq, i) => {
      const pickedOpt = mockAnswers[i] != null ? sq.order[mockAnswers[i] as number] : null;
      const right = pickedOpt === sq.q.correct;
      if (right) score++;
      else wrong.push({ q: sq.q, pickedText: pickedOpt != null ? (sq.q.options[pickedOpt] ?? null) : null });
      const b = breakdown[sq.q.topic] ?? { right: 0, total: 0 };
      b.total++; if (right) b.right++;
      breakdown[sq.q.topic] = b;
      record.mutate({ questionId: sq.q.id, correct: right, mode: "mock" });
    });
    const used = Math.min(3600, Math.round((Date.now() - mockStart.current) / 1000));
    saveMock.mutate({ score, secondsUsed: used, bundesland, breakdown: JSON.stringify(breakdown) });
    setMockResult({ score, breakdown, wrong });
  }
  const trySubmitMock = () => {
    const unanswered = mockAnswers.filter((a) => a == null).length;
    if (unanswered > 0 && !confirmSubmit) { setConfirmSubmit(true); return; }
    finishMock();
  };

  if (state.isPending) return <div className="min-h-screen bg-[var(--bg)] p-6 text-[var(--text)]">{STR.de.loading}</div>;
  if (state.error || !data) return <div className="min-h-screen bg-[var(--bg)] p-6 text-[var(--text)]">{STR.de.error}</div>;

  const topicLabel = (topic: string) =>
    topic === "demokratie" ? t.topicDemokratie : topic === "geschichte" ? t.topicGeschichte :
    topic === "gesellschaft" ? t.topicGesellschaft : t.topicBundesland;

  const searchResults = search.trim()
    ? my310.filter((q) => String(q.n) === search.trim() || q.text.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 20)
    : [];

  const daysLeft = data.examDate ? Math.ceil((new Date(`${data.examDate}T00:00:00`).getTime() - Date.now()) / 86400000) : null;

  return (
    <div dir={rtl ? "rtl" : "ltr"} className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="flex h-1.5" aria-hidden><div className="flex-1 bg-[#141310]" /><div className="flex-1 bg-[#c8102e]" /><div className="flex-1 bg-[#e8a812]" /></div>
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <button type="button" onClick={() => { setTab("start"); setSession(null); setMock(null); }} className="flex min-w-0 items-center gap-2.5 text-left">
            <img src={logo} alt="Einbürgerungstest Trainer logo" className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm" />
            <span className="min-w-0">
              <span className="serif block text-base font-bold leading-tight sm:hidden">Einbürgerungstest</span>
              <span className="serif hidden truncate text-base font-bold leading-tight sm:block sm:text-lg">Einbürgerungstest Trainer</span>
              <span className="hidden text-[11px] font-semibold text-[var(--dim)] sm:block">310 {t.questionsWord} · 33 · 60 {t.minutes} · {t.passLine}</span>
            </span>
          </button>
          <button type="button" onClick={startMock} className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] shadow-sm">
            {lang === "de" ? "Kostenlos testen" : lang === "en" ? "Try free test" : lang === "uk" ? "Безкоштовний тест" : lang === "ar" ? "جرّب مجاناً" : lang === "tr" ? "Ücretsiz dene" : "Бесплатный тест"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-32 pt-5">
        {!data.onboarded && tab === "start" ? (
          <Onboarding t={t} lang={lang} bundesland={bundesland}
            onReadyCheck={() => setTab("check")}
            onLang={(l) => setLangOverride(l)}
            onDone={(bl, l, date) => { saveSettings.mutate({ bundesland: bl, language: l, examDate: date, onboarded: true }); startSession(shuffle(my310.filter((q) => q.section === "general")).slice(0, 5), "5"); }} />
        ) : tab === "start" ? (
          <>
            <h1 className="serif text-4xl font-bold leading-tight">{t.heroTitle}</h1>
            <p className="mt-2 text-[var(--dim)]">{t.heroSub}</p>
            {payNotice && (
              <p className="mt-4 rounded-2xl bg-[var(--green-bg)] p-3 text-sm font-semibold" role="status">
                {payNotice} <button type="button" onClick={() => setPayNotice("")} className="ml-2 underline" aria-label={t.close}>✕</button>
              </p>
            )}
            <div className="mt-5 flex items-center gap-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <ReadinessRing value={readiness} label={t.readiness} />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--dim)]">{t.readiness}</div>
                <div className="mt-1 font-medium">{seen} {t.of} 310 {t.seen} · {mastered} ✓✓{bestMock != null ? ` · Mock: ${bestMock}/33` : ""}</div>
                <div className="mt-1 text-sm text-[var(--dim)]">{bundesland}{daysLeft != null && daysLeft >= 0 ? ` · ${daysLeft} ${t.daysLeft}` : ""} · {mistakeIds.length} {t.mistakes}</div>
                <div className="mt-2 text-sm">{daysLeft != null && daysLeft > 0 && seen < 310
                  ? `${Math.ceil((310 - seen) / daysLeft)} ${t.neededPerDay}` : t.perDay}</div>
              </div>
            </div>
            <button type="button" onClick={() => setTab("check")}
              className="mt-4 w-full rounded-3xl border-2 border-[var(--gold)] bg-[var(--surface)] p-5 text-left">
              <span className="serif block text-2xl font-bold">✅ Einbürgerungs-Check</span>
              <span className="mt-1 block text-sm leading-relaxed text-[var(--dim)]">{t.readyCheckDesc}</span>
              <span className="mt-2 block text-sm font-bold text-[var(--accent-text)]">{t.readyCheckCta}</span>
            </button>
            <GuideCards lang={lang} bundesland={bundesland} />
            <button type="button" onClick={startMock} className="mt-4 w-full rounded-3xl bg-[var(--accent)] p-5 text-left text-[var(--on-accent)]">
              <span className="serif block text-2xl font-bold">{t.mockStart} →</span>
              <span className="mt-1 block text-sm opacity-90">{t.mockMeta}</span>
            </button>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <ModeCard label={t.quickQuiz} onClick={() => startSession(shuffle(unseenFirst(my310)).slice(0, 10), t.quickQuiz)} />
              <ModeCard label={`${t.mistakes} (${mistakeIds.length})`} onClick={() => startSession(my310.filter((q) => mistakeIds.includes(q.id)), t.mistakes)} disabled={!mistakeIds.length} />
              <ModeCard label={`${t.stateDrill} · ${bundesland}`} onClick={() => startSession(QUESTIONS.filter((q) => q.state === bundesland), t.stateDrill)} />
              <ModeCard label={t.pictureDrill} onClick={() => startSession(my310.filter((q) => q.picture), t.pictureDrill)} />
              <ModeCard label={`✅ ${t.readyCheck}`} onClick={() => setTab("check")} />
              <ModeCard label={`🖼️ ${t.pictureCoach}`} onClick={() => setTab("coach")} />
              <ModeCard label={t.allQuestions} onClick={() => startSession(unseenFirst(my310), t.allQuestions)} />
              <ModeCard label={`${t.bookmarks} (${data.bookmarks.length})`} onClick={() => startSession(my310.filter((q) => data.bookmarks.includes(q.id)), t.bookmarks)} disabled={!data.bookmarks.length} />
            </div>
            <button type="button" onClick={() => setPaywallOpen(true)}
              className="mt-4 w-full rounded-3xl border-2 border-[var(--gold)] bg-[var(--surface)] p-5 text-left">
              <span className="serif block text-xl font-bold">⭐ {data.unlocked ? (data.paidEmail ? t.lifetimeActivePaid : t.lifetimeActive) : t.proTitle}</span>
              <span className="mt-1 block text-sm text-[var(--dim)]">{t.proSub}</span>
              {!data.unlocked && (
                <span className="mt-2 block text-sm font-semibold">
                  {t.freeTier}: {t.allQuestions} · {t.mockPerDay} → {t.lifetime}
                </span>
              )}
            </button>
            <h2 className="serif mt-7 text-2xl font-bold">{t.topics}</h2>
            <div className="mt-3 space-y-2">
              {["demokratie", "geschichte", "gesellschaft", "bundesland"].map((topic) => {
                const qs = my310.filter((q) => q.topic === topic);
                const doneCount = qs.filter((q) => attemptMap.get(q.id)?.lastCorrect).length;
                return (
                  <button key={topic} type="button" onClick={() => startSession(unseenFirst(qs), topicLabel(topic))}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                    <span className="flex-1 font-semibold">{topicLabel(topic)}</span>
                    <span className="text-sm text-[var(--dim)]">{doneCount}/{qs.length}</span>
                    <span className="h-2 w-24 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full bg-[var(--green)]" style={{ width: `${qs.length ? (doneCount / qs.length) * 100 : 0}%` }} /></span>
                  </button>
                );
              })}
            </div>
            <input aria-label={t.search} placeholder={t.search} value={search} onChange={(e) => setSearch(e.target.value)}
              className="mt-6 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" />
            {searchResults.map((q) => (
              <button key={q.id} type="button" onClick={() => startSession([q], `${t.question} ${q.n}`)}
                className="mt-2 block w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                <span className="text-xs font-bold text-[var(--dim)]">{q.section === "state" ? q.state : t.general} · {t.question} {q.n}</span>
                <span className="serif block" dir="ltr" lang="de">{q.text}</span>
              </button>
            ))}
            <Settings t={t} lang={lang} bundesland={bundesland} examDate={data.examDate} unlocked={data.unlocked}
              paidEmail={data.paidEmail}
              onMollieUnlock={(email) => { void api.setPaidEmail({ email }); pay.setPaidEmail(email); unlockMut.mutate(true); }}
              onResetFree={() => unlockMut.mutate(false)}
              onSave={(bl, l, date) => { setLangOverride(l); saveSettings.mutate({ bundesland: bl, language: l, examDate: date, onboarded: true }); }} />
            <p className="mt-6 text-xs leading-relaxed text-[var(--dim)]">{t.disclaimer}</p>
          </>
        ) : tab === "check" ? (
          <Suspense fallback={<div className="py-10 text-center">{t.loading}</div>}><ReadyCheck lang={lang} onClose={() => setTab("start")} /></Suspense>
        ) : tab === "coach" ? (
          <Suspense fallback={<div className="py-10 text-center">{t.loading}</div>}><PictureCoach lang={lang} onClose={() => setTab("start")} /></Suspense>
        ) : tab === "learn" ? (
          session ? (
            <LearnSession t={t} lang={lang} unlocked={data.unlocked} onPaywall={() => setPaywallOpen(true)} onPictureCoach={() => setTab("coach")} session={session} label={sessionLabel} idx={idx} picked={picked}
              rightCount={sessionRight} bookmarks={data.bookmarks} topicLabel={topicLabel}
              onPick={(pos) => {
                if (picked != null) return;
                setPicked(pos);
                const sq = session[idx]; if (!sq) return;
                const right = sq.order[pos] === sq.q.correct;
                if (right) setSessionRight((r) => r + 1);
                record.mutate({ questionId: sq.q.id, correct: right, mode: "learn" });
              }}
              onNext={() => { setPicked(null); setIdx((i) => i + 1); }}
              onBookmark={(id, b) => bookmarkMut.mutate({ questionId: id, bookmarked: b })}
              onRestart={() => startSession(session.map((s) => s.q), sessionLabel)}
              onHome={() => { setSession(null); setTab("start"); }} />
          ) : (
            <div className="py-10 text-center">
              <p className="text-[var(--dim)]">{mistakeIds.length ? `${mistakeIds.length} ${t.mistakes}` : t.noMistakes}</p>
              <button type="button" onClick={() => startSession(shuffle(unseenFirst(my310)).slice(0, 10), t.quickQuiz)}
                className="mt-4 rounded-2xl bg-[var(--accent)] px-6 py-3 font-bold text-[var(--on-accent)]">{t.quickQuiz}</button>
            </div>
          )
        ) : tab === "exam" ? (
          !mock ? (
            <div>
              <h1 className="serif text-4xl font-bold">{t.mockTitle}</h1>
              <p className="mt-3 leading-relaxed">{t.mockIntro}</p>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                {[["33", t.questionsWord], ["60:00", t.minutes], ["17", t.passMark]].map(([v, l]) => (
                  <div key={l} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <div className="serif text-3xl font-bold">{v}</div><div className="text-xs text-[var(--dim)]">{l}</div>
                  </div>
                ))}
              </div>
              <button type="button" onClick={startMock} className="mt-5 w-full rounded-3xl bg-[var(--accent)] p-5 text-xl font-bold text-[var(--on-accent)]">{t.beginMock}</button>
              <MockHistory t={t} mocks={data.mocks} />
            </div>
          ) : mockResult ? (
            <div className="text-center">
              <div className="serif text-6xl font-bold">{mockResult.score}<span className="text-3xl text-[var(--dim)]">/33</span></div>
              <h2 className="serif mt-2 text-3xl font-bold">{mockResult.score >= 17 ? t.passed : t.failed}</h2>
              <p className="mt-1 text-[var(--dim)]">{t.passLine}{mockResult.score >= 15 && mockResult.score < 17 ? ` · ${t.lidNote}` : ""}</p>
              <div className="mx-auto mt-4 max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                <p className="font-bold">{GUIDE[lang].mockLinesTitle}</p>
                <p className="mt-2 text-sm">{mockResult.score >= 15 ? "✓" : "○"} {GUIDE[lang].line15} — {mockResult.score >= 15 ? GUIDE[lang].line15Reached : GUIDE[lang].lineNotReached}</p>
                <p className="mt-1 text-sm">{mockResult.score >= 17 ? "✓" : "○"} {GUIDE[lang].line17} — {mockResult.score >= 17 ? GUIDE[lang].line17Reached : GUIDE[lang].lineNotReached}</p>
                <p className="mt-2 text-sm text-[var(--dim)]">{GUIDE[lang].readinessTarget}</p>
              </div>
              <div className="mx-auto mt-5 max-w-md space-y-2 text-left">
                {Object.entries(mockResult.breakdown).map(([topic, b]) => (
                  <div key={topic} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
                    <span className="flex-1 font-medium">{topicLabel(topic)}</span><span>{b.right}/{b.total}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" disabled={!mockResult.wrong.length}
                  onClick={() => { const qs = mockResult.wrong.map((w) => w.q); setMock(null); setMockResult(null); startSession(qs, t.mistakes, true); }}
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)] disabled:opacity-70">{t.reviewMistakes} ({mockResult.wrong.length})</button>
                <button type="button" onClick={startMock} className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">{t.newMock}</button>
              </div>
              {mockResult.wrong.length > 0 && (
                <section className="mx-auto mt-7 max-w-md text-left" aria-label={t.reviewTitle}>
                  <h3 className="serif text-2xl font-bold">{t.reviewTitle}</h3>
                  <div className="mt-3 space-y-2">
                    {mockResult.wrong.map(({ q, pickedText }) => (
                      <div key={q.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                        <div className="text-xs font-bold text-[var(--dim)]">{q.section === "state" ? q.state : t.general} · {t.question} {q.n}</div>
                        <p className="serif mt-1 font-bold" dir="ltr" lang="de">{q.text}</p>
                        <p className="mt-2 text-sm"><span className="font-semibold text-[var(--accent-text)]">✗ {t.yourAnswer}:</span>{" "}
                          <span dir="ltr" lang="de">{pickedText ?? t.noAnswer}</span></p>
                        <p className="mt-1 text-sm"><span className="font-semibold text-[var(--green)]">✓ {t.correctAnswer}:</span>{" "}
                          <span dir="ltr" lang="de">{q.options[q.correct]}</span></p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold">{t.question} {mockIdx + 1}/33</span>
                <span className={`rounded-full px-3 py-1 font-mono font-bold ${secondsLeft < 300 ? "bg-[var(--red-bg)] text-[var(--accent-text)]" : "bg-[var(--surface2)]"}`}>
                  {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:{String(secondsLeft % 60).padStart(2, "0")}
                </span>
                <span className="text-sm text-[var(--dim)]">{mockAnswers.filter((a) => a != null).length} {t.answered}</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]">
                <div className="h-full bg-[var(--gold-bg)] transition-all" style={{ width: `${((mockIdx + 1) / 33) * 100}%` }} />
              </div>
              {mock[mockIdx] && (
                <QuestionCard t={t} sq={mock[mockIdx]} picked={mockAnswers[mockIdx] ?? null} reveal={false} lang={lang}
                  bookmarked={data.bookmarks.includes(mock[mockIdx].q.id)}
                  onBookmark={(b) => bookmarkMut.mutate({ questionId: (mock[mockIdx] as SessionQ).q.id, bookmarked: b })}
                  onPick={(pos) => { setConfirmSubmit(false); setMockAnswers((a) => a.map((v, i) => (i === mockIdx ? pos : v))); }} />
              )}
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={mockIdx === 0} onClick={() => setMockIdx((i) => i - 1)} className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold disabled:opacity-70">{t.back}</button>
                {mockIdx < 32
                  ? <button type="button" onClick={() => setMockIdx((i) => i + 1)} className="flex-1 rounded-2xl bg-[var(--text)] px-5 py-3 font-bold text-[var(--bg)]">{t.next} →</button>
                  : <button type="button" onClick={trySubmitMock} className="flex-1 rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)]">
                      {confirmSubmit ? `${mockAnswers.filter((a) => a == null).length} ${t.unanswered} – ${t.submitAnyway}` : t.submitMock}
                    </button>}
              </div>
              {mockIdx < 32 && (
                <button type="button" onClick={trySubmitMock} className="mt-3 w-full rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">
                  {confirmSubmit ? `${mockAnswers.filter((a) => a == null).length} ${t.unanswered} – ${t.submitAnyway}` : t.submitMock}
                </button>
              )}
              <div className="mt-4 flex flex-wrap gap-1.5" aria-label={t.questionOverview}>
                {mock.map((sq, i) => (
                  <button key={sq.q.id} type="button" aria-label={`${t.question} ${i + 1}`} onClick={() => setMockIdx(i)}
                    className={`h-9 w-9 rounded-lg text-sm font-bold ${i === mockIdx ? "bg-[var(--text)] text-[var(--bg)]" : mockAnswers[i] != null ? "bg-[var(--green-bg)] text-[var(--green)]" : "bg-[var(--surface2)]"}`}>{i + 1}</button>
                ))}
              </div>
            </div>
          )
        ) : tab === "progress" ? (
          <div>
            <h1 className="serif text-4xl font-bold">{t.progress}</h1>
            <div className="mt-5 flex items-center gap-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <ReadinessRing value={readiness} label={t.readiness} />
              <div>
                <div className="font-medium">{seen}/310 {t.seen} · {mastered} {t.twiceRight} · {mistakeIds.length} {t.mistakes}</div>
                <div className="mt-1 text-sm text-[var(--dim)]">{data.totalAttempts} {t.answersTotal}{daysLeft != null && daysLeft >= 0 ? ` · ${daysLeft} ${t.daysLeft}` : ""}</div>
                <p className="mt-2 text-sm">{t.studyPlan}: {daysLeft != null && daysLeft > 0 && seen < 310
                  ? `${Math.ceil((310 - seen) / daysLeft)} ${t.neededPerDay}` : t.perDay}</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {["demokratie", "geschichte", "gesellschaft", "bundesland"].map((topic) => {
                const qs = my310.filter((q) => q.topic === topic);
                const right = qs.filter((q) => attemptMap.get(q.id)?.lastCorrect).length;
                const seenT = qs.filter((q) => attemptMap.has(q.id)).length;
                return (
                  <div key={topic} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <div className="flex justify-between font-semibold"><span>{topicLabel(topic)}</span><span className="text-[var(--dim)]">{right}/{qs.length} · {seenT} {t.seen}</span></div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full bg-[var(--green)]" style={{ width: `${(right / qs.length) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[var(--dim)]">{t.topicNote}</p>
            <MockHistory t={t} mocks={data.mocks} />
            <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="font-semibold">{t.catalogue}: Stand {data.catalogue.stand}</div>
              <div className="text-sm text-[var(--dim)]">{data.catalogue.stand === "07.05.2025" ? t.catalogueUnchanged : `${t.catalogueChanged} (${data.catalogue.note})`}{data.catalogue.checkedAt ? ` ${t.lastChecked}: ${new Date(data.catalogue.checkedAt).toLocaleDateString()}` : ""}</div>
              <button type="button" disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()} className="mt-3 rounded-xl bg-[var(--surface2)] px-4 py-2 font-bold disabled:opacity-70">
                {refreshMut.isPending ? "…" : t.refreshNow}
              </button>
            </div>
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="font-semibold">{t.exportBackup} / {t.restoreBackup}</div>
              <p className="mt-1 text-sm text-[var(--dim)]">{t.backupNote}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={exportBackup} className="rounded-xl bg-[var(--surface2)] px-4 py-2.5 font-bold">⬇ {t.exportBackup}</button>
                <button type="button" onClick={() => backupInputRef.current?.click()} className="rounded-xl bg-[var(--surface2)] px-4 py-2.5 font-bold">⬆ {t.restoreBackup}</button>
                <input ref={backupInputRef} type="file" accept="application/json" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); e.target.value = ""; }} />
              </div>
              {backupMsg && <p className="mt-2 text-sm font-semibold" role="status">{backupMsg}</p>}
            </div>
            <ResetButton t={t} onReset={() => resetMut.mutate()} />
          </div>
        ) : tab === "info" ? (
          <><Info t={t} lang={lang} /><GuideCards lang={lang} bundesland={bundesland} /></>
        ) : null}
        <footer className="mt-14 border-t border-[var(--border)] pt-6 text-sm leading-relaxed text-[var(--dim)]">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-start gap-3">
              <img src={logo} alt="" className="h-10 w-10 rounded-xl object-cover shadow-sm" />
              <div>
                <p className="serif font-bold text-[var(--text)]">Einbürgerungstest Trainer</p>
                <p className="mt-1 max-w-md text-xs">{t.disclaimer}</p>
              </div>
            </div>
            <div className="text-xs">
              <p className="font-bold text-[var(--text)]">Impressum &amp; Datenschutz</p>
              <p className="mt-1">QrSortable · Einzelunternehmen · Nisha Das, Fahlenbacher Str. 33, 85296 Rohrbach, Germany · <a href="mailto:app.desk@ik.me" className="underline">app.desk@ik.me</a></p>
              <p className="mt-1">
                <a href="/datenschutz/" className="underline">Datenschutzerklärung</a>
                {" · "}
                <a href="/impressum/" className="underline">Impressum</a>
                {" · "}
                <a href="/agb/" className="underline">AGB / Terms</a>
              </p>
              <p className="mt-1">{lang === "de" ? "Dein Fortschritt bleibt nur auf deinem Gerät. Kein Tracking, keine Werbung, kein Konto." : "Your progress is stored only on your device. No tracking, no ads, no account."}</p>
              <p className="mt-2">{lang === "de" ? "App für iOS & Android bald verfügbar — die Webversion funktioniert bereits." : "iOS & Android app coming soon — the web version already works."}</p>
            </div>
          </div>
        </footer>
      </main>

      {paywallOpen && (
        <Paywall t={t} seen={seen} mocks={data.mocks.length} unlocked={data.unlocked} paid={!!data.paidEmail}
          onUnlock={() => unlockMut.mutate(true)} onClose={() => setPaywallOpen(false)} />
      )}
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border)] bg-[var(--surface)] pb-safe" aria-label={t.mainNav}>
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {([["start", "🏠", t.start], ["learn", "📚", t.learn], ["exam", "⏱️", t.exam], ["progress", "📈", t.progress], ["info", "ℹ️", t.info]] as [Tab, string, string][]).map(([key, icon, label]) => (
            <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}
              className={`flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-2 text-[11px] font-semibold leading-tight ${tab === key ? "text-[var(--accent-text)]" : "text-[var(--dim)]"}`}>
              <span className="text-xl" aria-hidden>{icon}</span><span className="w-full truncate text-center">{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function GuideCards({ lang, bundesland }: { lang: Lang; bundesland: string }) {
  const g = GUIDE[lang];
  const [testDate, setTestDate] = useState("");
  const [plz, setPlz] = useState("");
  const [state, setState] = useState(bundesland);
  useEffect(() => { setState(bundesland); }, [bundesland]);
  const win = testDate ? resultWindow(testDate) : null;
  const fmt = (d: Date) => d.toLocaleDateString(lang === "de" ? "de-DE" : lang === "en" ? "en-GB" : lang, { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="mt-4 space-y-4">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" aria-label={g.resultTitle}>
        <h2 className="serif text-2xl font-bold">✉️ {g.resultTitle}</h2>
        <p className="mt-2 leading-relaxed">{g.resultIntro}</p>
        <p className="mt-2 text-sm font-semibold">{g.resultMarkingNow}</p>
        <label className="mt-4 block text-sm font-semibold" htmlFor="result-test-date">{g.resultDateLabel}</label>
        <input id="result-test-date" type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[var(--text)]" />
        {win && (
          <div className="mt-3 rounded-2xl bg-[var(--surface2)] p-4" role="status">
            <p className="font-semibold">{win.reached ? g.resultReached : g.resultNotYet}</p>
            <p className="mt-2">{g.resultWindow}: <strong>{fmt(win.from)} – {fmt(win.to)}</strong></p>
            <p className="mt-1 text-sm text-[var(--dim)]">{g.resultChase} ({fmt(win.chase)})</p>
          </div>
        )}
        <p className="mt-3 text-sm leading-relaxed">{g.resultPost}</p>
        <p className="mt-2 text-sm leading-relaxed">{g.resultAddress}</p>
        <p className="mt-2 text-sm leading-relaxed">{g.resultLost}</p>
        <p className="mt-3 text-xs text-[var(--dim)]">{g.resultSource}{" "}
          <a href={BAMF_PAGE_URL} target="_blank" rel="noreferrer" className="font-bold underline">BAMF ↗</a></p>
      </section>
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" aria-label={g.centreTitle}>
        <h2 className="serif text-2xl font-bold">📍 {g.centreTitle}</h2>
        <p className="mt-2 leading-relaxed">{g.centreIntro}</p>
        <label className="mt-4 block text-sm font-semibold" htmlFor="centre-state">{g.centreState}</label>
        <select id="centre-state" value={state} onChange={(e) => setState(e.target.value)}
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[var(--text)]">
          {STATES.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <label className="mt-3 block text-sm font-semibold" htmlFor="centre-plz">{g.centrePlz}</label>
        <input id="centre-plz" inputMode="numeric" maxLength={5} value={plz}
          onChange={(e) => setPlz(e.target.value.replace(/[^0-9]/g, ""))}
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[var(--text)]" />
        <ol className="mt-4 list-decimal space-y-2 pl-5 leading-relaxed">
          {g.centreSteps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="mt-3 font-semibold">{g.centreFee}</p>
        <p className="mt-1 font-semibold">{g.centreBring}</p>
        <p className="mt-2 text-sm text-[var(--dim)]">{g.centreNoLive}</p>
        <a href={BAMF_PAGE_URL} target="_blank" rel="noreferrer"
          className="mt-4 block rounded-2xl bg-[var(--accent)] p-4 text-center font-bold text-[var(--on-accent)]">
          {g.centreOpenBamf} · {state}{plz ? ` · ${plz}` : ""}
        </a>
        <p className="mt-3 text-xs text-[var(--dim)]">{g.centreSource}</p>
      </section>
    </div>
  );
}

function Paywall({ t, seen, mocks, unlocked, paid, onUnlock, onClose }: {
  t: Dict; seen: number; mocks: number; unlocked: boolean; paid: boolean; onUnlock: () => void; onClose: () => void;
}) {
  const [plan, setPlan] = useState<"free" | "lifetime">("lifetime");
  const [notice, setNotice] = useState(false);
  // Mollie paid checkout (alongside the free preview unlock below).
  const [payEmail, setPayEmail] = useState("");
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState("");
  const startMolliePay = async () => {
    const email = payEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) { setPayErr(t.payError); return; }
    setPayErr("");
    setPaying(true);
    try {
      const { checkoutUrl } = await pay.createCheckout(email);
      window.location.href = checkoutUrl;
    } catch {
      setPayErr(t.payError);
      setPaying(false);
    }
  };
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={t.proTitle}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--bg)] p-5 pb-safe text-[var(--text)] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="serif text-3xl font-bold leading-tight">{t.proTitle}</h2>
          <button type="button" aria-label={t.back} onClick={onClose} className="rounded-full bg-[var(--surface2)] px-3 py-1 text-lg font-bold">✕</button>
        </div>
        <p className="mt-2 text-[var(--dim)]">{t.proSub}</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" aria-pressed={plan === "free"} onClick={() => setPlan("free")}
            className={`rounded-3xl border-2 p-4 text-left ${plan === "free" ? "border-[var(--text)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
            <span className="serif block text-lg font-bold">{t.freeTier}</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">{seen}/310 {t.questionsWord} · {Math.min(mocks, 1)}/1 Mock {t.usedOf}</span>
            <span className="mt-3 block space-y-1.5 text-sm">
              {t.freeFeatures.map((f) => <span key={f} className="block">✓ {f}</span>)}
            </span>
          </button>
          <button type="button" aria-pressed={plan === "lifetime"} onClick={() => setPlan("lifetime")}
            className={`rounded-3xl border-2 p-4 text-left ${plan === "lifetime" ? "border-[var(--gold)] bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
            <span className="serif block text-lg font-bold">⭐ {t.lifetime}</span>
            <span className="mt-1 block text-sm text-[var(--dim)]">{t.launchPriceNote}</span>
            <span className="mt-3 block space-y-1.5 text-sm">
              {t.proFeatures.map((f) => <span key={f} className="block">✓ {f}</span>)}
            </span>
          </button>
        </div>
        {(notice || unlocked) && <p className="mt-4 rounded-2xl bg-[var(--green-bg)] p-3 text-sm font-semibold" role="status">{paid ? t.lifetimeActivePaid : t.lifetimeActive}</p>}
        {plan === "lifetime" && !unlocked && (
          <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <label className="block text-sm font-semibold" htmlFor="pay-email">{t.payEmailLabel}</label>
            <input id="pay-email" type="email" inputMode="email" autoComplete="email" value={payEmail}
              onChange={(e) => setPayEmail(e.target.value)} placeholder={t.payEmailPlaceholder}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3" />
            {payErr && <p className="mt-2 text-sm font-semibold text-[var(--red)]" role="alert">{payErr}</p>}
            <button type="button" onClick={startMolliePay} disabled={paying}
              className="mt-3 w-full rounded-3xl bg-[var(--accent)] p-4 text-lg font-bold text-[var(--on-accent)] disabled:opacity-70">
              {paying ? t.payingRedirect : t.payWithMollie.replace("{price}", pay.displayPrice())}
            </button>
          </div>
        )}
        <button type="button" onClick={() => {
            if (plan === "lifetime" && !unlocked) { onUnlock(); setNotice(true); }
            else onClose();
          }}
          className="mt-5 w-full rounded-3xl bg-[var(--accent)] p-4 text-lg font-bold text-[var(--on-accent)]">
          {plan === "lifetime" && !unlocked ? t.unlock : t.continueFree}
        </button>
        <button type="button" onClick={onClose} className="mt-2 w-full rounded-3xl bg-[var(--surface2)] p-3 font-bold">{t.continueFree}</button>
        <p className="mt-3 text-xs text-[var(--dim)]">{t.proNote}</p>
      </div>
    </div>
  );
}

function ReadinessRing({ value, label }: { value: number; label: string }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`${label} ${value}%`}>
      <svg viewBox="0 0 84 84" className="h-24 w-24 -rotate-90">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--surface2)" strokeWidth="9" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={value >= 70 ? "var(--green)" : "var(--gold)"} strokeWidth="9"
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * value) / 100} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center serif text-2xl font-bold">{value}%</div>
    </div>
  );
}

function ModeCard({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left font-bold disabled:opacity-70">
      {label} <span aria-hidden>→</span>
    </button>
  );
}

function Settings({ t, lang, bundesland, examDate, unlocked, paidEmail, onMollieUnlock, onResetFree, onSave }: {
  t: Dict; lang: Lang; bundesland: string; examDate: string | null; unlocked: boolean;
  paidEmail: string | null;
  onMollieUnlock: (email: string) => void;
  onResetFree: () => void;
  onSave: (bl: string, l: Lang, date: string | null) => void;
}) {
  const [bl, setBl] = useState(bundesland);
  const [l, setL] = useState<Lang>(lang);
  const [date, setDate] = useState(examDate ?? "");
  const [saved, setSaved] = useState(false);
  // Restore a Mollie purchase on this device.
  const [restoreEmail, setRestoreEmail] = useState(paidEmail ?? "");
  const [restoreMsg, setRestoreMsg] = useState("");
  const [deviceCount, setDeviceCount] = useState<number | null>(null);
  useEffect(() => { setRestoreEmail(paidEmail ?? ""); }, [paidEmail]);
  useEffect(() => {
    if (!paidEmail) return;
    pay.checkPaid(paidEmail, pay.getDeviceId()).then((r) => {
      if (r.paid && typeof r.deviceCount === "number") setDeviceCount(r.deviceCount);
    }).catch(() => undefined);
  }, [paidEmail]);
  const doRestore = async () => {
    const email = restoreEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) { setRestoreMsg(t.restoreNotFound); return; }
    const r = await pay.checkPaid(email, pay.getDeviceId());
    if (r.paid) {
      setRestoreMsg(t.paySuccess);
      onMollieUnlock(email);
      if (typeof r.deviceCount === "number") setDeviceCount(r.deviceCount);
    } else {
      setRestoreMsg(r.deviceLimit ? t.deviceLimit : t.restoreNotFound);
    }
  };
  const doRemoveDevice = async () => {
    if (!paidEmail) return;
    const r = await pay.removeDevice(paidEmail, pay.getDeviceId());
    if (r.ok && typeof r.count === "number") setDeviceCount(r.count);
  };
  useEffect(() => { setBl(bundesland); }, [bundesland]);
  useEffect(() => { setL(lang); }, [lang]);
  useEffect(() => { setDate(examDate ?? ""); }, [examDate]);
  return (
    <section className="mt-7 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5" aria-label={t.settings}>
      <h2 className="serif text-2xl font-bold">{t.settings}</h2>
      <label className="mt-4 block text-sm font-semibold" htmlFor="bl-select">{t.chooseState}</label>
      <select id="bl-select" value={bl} onChange={(e) => setBl(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
        {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <div className="mt-4 text-sm font-semibold">{t.chooseLang}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {LANGS.map((x) => (
          // Language applies immediately (not only after Save): tapping a
          // language must change the UI text at once and persist it, so
          // the choice survives navigation. (Bug Dec 31, 2026: the button
          // only set local draft state; text never changed until Save.)
          <button key={x.code} type="button" aria-pressed={l === x.code} onClick={() => { setL(x.code); onSave(bl, x.code, date || null); }}
            className={`rounded-full px-4 py-2 font-semibold ${l === x.code ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface2)]"}`}>{x.native}</button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-semibold" htmlFor="exam-date">{t.examDate}</label>
      <input id="exam-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3" />
      <button type="button" onClick={() => { onSave(bl, l, date || null); setSaved(true); setTimeout(() => setSaved(false), 2000); }}
        className="mt-4 w-full rounded-2xl bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)]">{saved ? t.saved : t.save}</button>
      <p className="mt-3 text-xs text-[var(--dim)]">{t.languageNote}</p>
      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <h3 className="text-base font-bold">{t.restoreTitle}</h3>
        <label className="mt-2 block text-sm font-semibold" htmlFor="restore-email">{t.payEmailLabel}</label>
        <input id="restore-email" type="email" inputMode="email" autoComplete="email" value={restoreEmail}
          onChange={(e) => setRestoreEmail(e.target.value)} placeholder={t.payEmailPlaceholder}
          className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3" />
        <button type="button" onClick={doRestore}
          className="mt-2 w-full rounded-2xl bg-[var(--surface2)] py-3 font-bold">{t.restoreButton}</button>
        {restoreMsg && <p className="mt-2 text-sm font-semibold" role="status">{restoreMsg}</p>}
        {paidEmail && (
          <div className="mt-3 text-sm">
            <div className="font-semibold">⭐ {paidEmail}</div>
            {deviceCount != null && <div className="mt-1 text-[var(--dim)]">{deviceCount}/5 {t.devices}</div>}
            <button type="button" onClick={doRemoveDevice} className="mt-2 rounded-xl bg-[var(--surface2)] px-4 py-2 text-sm font-bold">{t.removeDevice}</button>
          </div>
        )}
      </div>
      {unlocked && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <div className="text-sm font-semibold">⭐ {paidEmail ? t.lifetimeActivePaid : t.lifetimeActive}</div>
          <button type="button" onClick={onResetFree} className="mt-2 rounded-xl bg-[var(--surface2)] px-4 py-2 text-sm font-bold">{t.resetFree}</button>
        </div>
      )}
    </section>
  );
}

function Onboarding({ t, lang, bundesland, onLang, onDone, onReadyCheck }: {
  t: Dict; lang: Lang; bundesland: string;
  onLang: (l: Lang) => void; onDone: (bl: string, l: Lang, date: string | null) => void;
  onReadyCheck: () => void;
}) {
  const [bl, setBl] = useState(bundesland);
  const [date, setDate] = useState("");
  const S = (m: Record<Lang, string>) => m[lang];
  const steps: { n: string; title: string; body: string }[] = [
    { n: "1", title: S({ de: "Bundesland wählen", en: "Pick your Bundesland", uk: "Оберіть землю", ar: "اختر ولايتك", tr: "Eyaletini seç", ru: "Выберите землю" }),
      body: S({ de: "3 deiner 33 Fragen kommen aus deinem Bundesland – aus nur 10 Fragen.", en: "3 of your 33 questions come from your Bundesland — from just 10 questions.", uk: "3 із 33 питань – про вашу землю, лише з 10 питань.", ar: "3 من أسئلتك الـ33 من ولايتك – من 10 أسئلة فقط.", tr: "33 sorunun 3'ü eyaletinden – sadece 10 sorudan.", ru: "3 из 33 вопросов – про вашу землю, всего из 10 вопросов." }) },
    { n: "2", title: S({ de: "In deiner Sprache verstehen", en: "Understand in your language", uk: "Зрозуміти своєю мовою", ar: "افهم بلغتك", tr: "Kendi dilinde anla", ru: "Понять на своём языке" }),
      body: S({ de: "Merkwörter auf Deutsch – die wichtigsten Wörter jeder Frage, zum Einprägen.", en: "German keywords — the most important words of each question, to remember.", uk: "Німецькі ключові слова — найважливіші слова кожного питання, щоб запам'ятати.", ar: "كلمات ألمانية مفتاحية — أهم كلمات كل سؤال، للحفظ.", tr: "Almanca anahtar kelimeler — her sorunun en önemli kelimeleri, akılda tutmak için.", ru: "Немецкие ключевые слова — самые важные слова каждого вопроса, чтобы запомнить." }) },
    { n: "3", title: S({ de: "Mock bestehen, dann echt", en: "Pass the mock, then the real thing", uk: "Скласти пробний, потім справжній", ar: "انجح في التجريبي ثم الحقيقي", tr: "Denemeyi geç, sonra gerçeğini", ru: "Сдать пробный, потом настоящий" }),
      body: S({ de: "33 Fragen, 60 Minuten, ab 17 bestanden – genau wie im echten Test. Ziele auf 25+.", en: "33 questions, 60 minutes, pass at 17 — exactly like the real test. Aim for 25+.", uk: "33 питання, 60 хвилин, складено від 17 – як справжній тест. Цільтеся у 25+.", ar: "33 سؤالاً، 60 دقيقة، النجاح من 17 – مثل الاختبار الحقيقي. استهدف 25+.", tr: "33 soru, 60 dakika, 17'den itibaren başarılı – gerçek test gibi. 25+ hedefle.", ru: "33 вопроса, 60 минут, сдано от 17 – как настоящий тест. Цельтесь в 25+." }) },
  ];
  const features: { icon: string; title: string; body: string }[] = [
    { icon: "🗺️", title: S({ de: "Bundesland-Drill", en: "Bundesland drill", uk: "Тренування землі", ar: "تدريب الولاية", tr: "Eyalet çalışması", ru: "Тренировка земли" }),
      body: S({ de: "Alle 10 Fragen deines Bundeslandes – die 3 Punkte, die andere verschenken.", en: "All 10 questions from your Bundesland — the 3 points others give away.", uk: "Усі 10 питань вашої землі – 3 бали, які інші втрачають.", ar: "كل أسئلة ولايتك العشرة – النقاط الثلاث التي يضيّعها الآخرون.", tr: "Eyaletinin 10 sorusunun tamamı – başkalarının kaybettiği 3 puan.", ru: "Все 10 вопросов вашей земли – 3 балла, которые другие теряют." }) },
    { icon: "🖼️", title: S({ de: "Alle 13 Bildfragen", en: "All 13 picture questions", uk: "Усі 13 питань з картинками", ar: "كل أسئلة الصور الـ13", tr: "13 resimli sorunun tamamı", ru: "Все 13 вопросов с картинками" }),
      body: S({ de: "Wappen, Flaggen, Stimmzettel und Kartenlage – im Bilder-Trainer geübt, nicht übersprungen.", en: "Coats of arms, flags, ballot papers and map locations — practised in the Picture Coach, not skipped.", uk: "Герби, прапори, бюлетені та розташування на карті – відпрацьовані в Тренері картинок, не пропущені.", ar: "الشعارات والأعلام وأوراق الاقتراع والمواقع على الخريطة – متدرَّب عليها في مدرب الصور، لا متخطَّاة.", tr: "Armalar, bayraklar, oy pusulaları ve harita konumları – Resim Antrenörü'nde çalışılmış, atlanmamış.", ru: "Гербы, флаги, бюллетени и расположение на карте – отработаны в Тренере картинок, не пропущены." }) },
    { icon: "💡", title: S({ de: "Merkwörter, die helfen", en: "Keywords that help you remember", uk: "Ключові слова, що допомагають запам'ятати", ar: "كلمات مفتاحية تساعدك على التذكر", tr: "Hatırlamanıza yardımcı anahtar kelimeler", ru: "Ключевые слова, которые помогают запомнить" }),
      body: S({ de: "Die wichtigsten deutschen Wörter jeder Frage – damit du die Antwort wiedererkennst, auch wenn die Reihenfolge gemischt ist.", en: "The most important German words of each question — so you recognise the answer even when the order is shuffled.", uk: "Найважливіші німецькі слова кожного питання — щоб впізнати відповідь, навіть коли порядок перемішано.", ar: "أهم الكلمات الألمانية في كل سؤال — لتتعرّف على الإجابة حتى عند خلط الترتيب.", tr: "Her sorunun en önemli Almanca kelimeleri — sıra karışsa bile cevabı tanıyasın diye.", ru: "Самые важные немецкие слова каждого вопроса — чтобы узнать ответ, даже когда порядок перемешан." }) },
    { icon: "⏱️", title: S({ de: "Echte Prüfungssimulation", en: "Real mock exam", uk: "Справжній пробний іспит", ar: "امتحان تجريبي حقيقي", tr: "Gerçek deneme sınavı", ru: "Настоящий пробный экзамен" }),
      body: S({ de: "33 Fragen in 60 Minuten, mit Ergebnis, Fehleranalyse und Bereitschafts-Ring.", en: "33 questions in 60 minutes, with a score, mistake review and readiness ring.", uk: "33 питання за 60 хвилин, з результатом, розбором помилок і кільцем готовності.", ar: "33 سؤالاً في 60 دقيقة، مع النتيجة ومراجعة الأخطاء وحلقة الجاهزية.", tr: "60 dakikada 33 soru, puan, hata analizi ve hazırlık halkasıyla.", ru: "33 вопроса за 60 минут, с результатом, разбором ошибок и кольцом готовности." }) },
    { icon: "🚫", title: S({ de: "Keine Werbung, nie", en: "No ads, ever", uk: "Без реклами, ніколи", ar: "بدون إعلانات، أبداً", tr: "Reklam yok, asla", ru: "Без рекламы, никогда" }),
      body: S({ de: "Lernen ohne Unterbrechung – auch nicht nach 5 Fragen. Kein Abo, keine Werbung.", en: "Learn without interruption — not even after 5 questions. No subscription, no ads.", uk: "Вчіться без перерв – навіть після 5 питань. Без підписки, без реклами.", ar: "تعلّم دون انقطاع – حتى بعد 5 أسئلة. بدون اشتراك، بدون إعلانات.", tr: "Kesintisiz öğren – 5 sorudan sonra bile değil. Abonelik yok, reklam yok.", ru: "Учитесь без перерывов – даже после 5 вопросов. Без подписки, без рекламы." }) },
    { icon: "📖", title: S({ de: "Echte Erklärungen — alle 460 Fragen", en: "Real explanations — all 460 questions", uk: "Справжні пояснення — усі 460 питань", ar: "شروح حقيقية — كل الأسئلة الـ460", tr: "Gerçek açıklamalar — 460 sorunun tamamı", ru: "Настоящие объяснения — все 460 вопросов" }),
      body: S({ de: "Jede der 460 Katalogfragen hat eine echte Erklärung in 6 Sprachen – sie sagt, warum die Antwort richtig ist.", en: "Every one of the 460 catalogue questions has a real explanation in 6 languages — it says why the answer is right.", uk: "Кожне з 460 питань каталогу має справжнє пояснення 6 мовами — чому відповідь правильна.", ar: "كل سؤال من أسئلة الكتالوج الـ460 له شرح حقيقي بـ6 لغات — يوضح سبب صحة الإجابة.", tr: "Katalogdaki 460 sorunun her birinin 6 dilde gerçek açıklaması var — cevabın neden doğru olduğunu söyler.", ru: "У каждого из 460 вопросов каталога есть настоящее объяснение на 6 языках — почему ответ правильный." }) },
    { icon: "✓", title: S({ de: "Geprüfte Antworten", en: "Verified answers", uk: "Перевірені відповіді", ar: "إجابات موثّقة", tr: "Doğrulanmış cevaplar", ru: "Проверенные ответы" }),
      body: S({ de: "Alle 460 Katalogfragen, Stand 07.05.2025 – Antworten gegen das BAMF-Testcenter geprüft.", en: "All 460 catalogue questions, as of 07.05.2025 — answers checked against the BAMF test centre.", uk: "Усі 460 питань каталогу, станом на 07.05.2025 – відповіді звірено з тест-центром BAMF.", ar: "كل أسئلة الكتالوج الـ460، بتاريخ 07.05.2025 – إجابات مدققة مع مركز اختبار BAMF.", tr: "Katalogdaki 460 sorunun tamamı, 07.05.2025 itibarıyla – cevaplar BAMF test merkeziyle doğrulandı.", ru: "Все 460 вопросов каталога, по состоянию на 07.05.2025 – ответы сверены с тест-центром BAMF." }) },
  ];
  const faqs = FAQS[lang].slice(0, 3);
  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero */}
      <section className="pt-2 text-center sm:pt-6">
        <img src={logo} alt="" className="mx-auto h-20 w-20 rounded-3xl object-cover shadow-lg" />
        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-bold text-[var(--accent-text)]">
          <span aria-hidden>✓</span>{S({ de: "Katalog Stand 07.05.2025 · Antworten geprüft", en: "Catalogue as of 07.05.2025 · Answers verified", uk: "Каталог від 07.05.2025 · Відповіді перевірено", ar: "الكتالوج بتاريخ 07.05.2025 · إجابات موثّقة", tr: "Katalog 07.05.2025 · Cevaplar doğrulandı", ru: "Каталог от 07.05.2025 · Ответы проверены" })}
        </p>
        <h1 className="serif mx-auto mt-4 max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">{t.heroTitle}</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-[var(--dim)]">{t.heroSub}</p>
        <div className="mx-auto mt-6 grid max-w-lg grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[["333,343", S({ de: "Einbürgerungen 2025", en: "naturalisations 2025", uk: "натуралізацій 2025", ar: "تجنيس 2025", tr: "vatandaşlık 2025", ru: "натурализаций 2025" })],
            ["310", t.stat310], ["33 · 60", t.statMock], ["17 ✓", t.statPass]].map(([v, l]) => (
            <div key={l} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="serif text-xl font-bold sm:text-2xl">{v}</div><div className="mt-0.5 text-[11px] leading-tight text-[var(--dim)]">{l}</div>
            </div>
          ))}
        </div>
        <a href="#setup" className="mt-7 inline-block rounded-full bg-[var(--accent)] px-7 py-3.5 text-base font-bold text-[var(--on-accent)] shadow-lg">
          {S({ de: "Kostenlos starten →", en: "Start free →", uk: "Почати безкоштовно →", ar: "ابدأ مجاناً →", tr: "Ücretsiz başla →", ru: "Начать бесплатно →" })}
        </a>
        <p className="mt-3 text-sm text-[var(--dim)]">{S({ de: "Kostenlos: Alle 310 Fragen + 1 Mock pro Tag · Kein Konto nötig", en: "Free: All 310 questions + 1 mock per day · No account needed", uk: "Безкоштовно: Усі 310 питань + 1 пробний на день · Без облікового запису", ar: "مجاني: كل الأسئلة الـ310 + امتحان تجريبي واحد يومياً · بدون حساب", tr: "Ücretsiz: 310 sorunun tamamı + günde 1 deneme · Hesap gerekmez", ru: "Бесплатно: Все 310 вопросов + 1 пробный в день · Без учётной записи" })}</p>
      </section>

      {/* Einbürgerungs-Check — prominent, visible on the very first visit */}
      <section aria-label="Einbürgerungs-Check">
        <button type="button" onClick={onReadyCheck}
          className="w-full rounded-[2rem] border-2 border-[var(--gold)] bg-[var(--surface)] p-6 text-left shadow-sm sm:p-8">
          <span className="serif block text-2xl font-bold sm:text-3xl">✅ Einbürgerungs-Check</span>
          <span className="mt-2 block leading-relaxed text-[var(--dim)]">{t.readyCheckDesc}</span>
          <span className="mt-3 block font-bold text-[var(--accent-text)]">{t.readyCheckCta}</span>
        </button>
      </section>

      {/* How it works */}
      <section>
        <h2 className="serif text-center text-3xl font-bold tracking-tight">{S({ de: "In drei Schritten bestehen", en: "Pass in three steps", uk: "Скласти за три кроки", ar: "انجح في ثلاث خطوات", tr: "Üç adımda geç", ru: "Сдать за три шага" })}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <article key={s.n} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <p className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-extrabold text-[var(--on-accent)]">{s.n}</p>
              <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--dim)]">{s.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Features */}
      <section>
        <h2 className="serif text-center text-3xl font-bold tracking-tight">{S({ de: "Alles, was du brauchst", en: "Everything you need", uk: "Усе, що вам потрібно", ar: "كل ما تحتاجه", tr: "İhtiyacın olan her şey", ru: "Всё, что вам нужно" })}</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {features.map((f) => (
            <article key={f.title} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
              <p aria-hidden className="text-2xl">{f.icon}</p>
              <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--dim)]">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="rounded-[2rem] bg-[#141310] p-6 text-white sm:p-10">
        <h2 className="serif text-3xl font-bold tracking-tight">{t.proTitle}</h2>
        <p className="mt-2 max-w-2xl text-white/80">{t.proSub}</p>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl bg-white/10 p-6 ring-1 ring-white/15">
            <p className="font-bold">{t.freeTier}</p>
            <p className="serif mt-1 text-3xl font-bold">€0</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-white/85">
              <li>{S({ de: "Alle 310 Fragen + 1 Mock pro Tag", en: "All 310 questions + 1 mock per day", uk: "Усі 310 питань + 1 пробний на день", ar: "كل الأسئلة الـ310 + امتحان تجريبي واحد يومياً", tr: "310 sorunun tamamı + günde 1 deneme", ru: "Все 310 вопросов + 1 пробный в день" })}</li>
              <li>{S({ de: "Alle Themen & Bundesland-Drill", en: "All topics & Bundesland drill", uk: "Усі теми та тренування землі", ar: "كل المواضيع وتدريب الولاية", tr: "Tüm konular ve eyalet çalışması", ru: "Все темы и тренировка земли" })}</li>
              <li>{S({ de: "Merkwörter zum Lernen", en: "Memory keywords to learn with", uk: "Ключові слова для запам'ятовування", ar: "كلمات مفتاحية للحفظ", tr: "Öğrenmek için anahtar kelimeler", ru: "Ключевые слова для запоминания" })}</li>
            </ul>
          </div>
          <div className="rounded-3xl bg-white p-6 text-[#141310] shadow-xl">
            <p className="font-bold">{t.lifetime}</p>
            <p className="serif mt-1 text-3xl font-bold">€4.99 <span className="text-base font-normal text-[var(--dim)]">{S({ de: "einmalig", en: "once", uk: "один раз", ar: "مرة واحدة", tr: "bir kez", ru: "один раз" })}</span></p>
            <p className="mt-1 text-sm text-[var(--dim)]">{S({ de: "Einmal zahlen, für immer lernen · Kein Abo", en: "Pay once, learn forever · No subscription", uk: "Заплатити раз – вчитися завжди · Без підписки", ar: "ادفع مرة واحدة، تعلّم للأبد · بدون اشتراك", tr: "Bir kez öde, ömür boyu öğren · Abonelik yok", ru: "Заплатить раз – учиться всегда · Без подписки" })}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              <li>{S({ de: "Alle 310 Fragen + alle Mocks", en: "All 310 questions + all mocks", uk: "Усі 310 питань + усі пробні", ar: "كل الأسئلة الـ310 + كل الامتحانات التجريبية", tr: "310 sorunun tamamı + tüm denemeler", ru: "Все 310 вопросов + все пробные" })}</li>
              <li>{S({ de: "Alle 13 Bildfragen", en: "All 13 picture questions", uk: "Усі 13 питань з картинками", ar: "كل أسئلة الصور الـ13", tr: "13 resimli sorunun tamamı", ru: "Все 13 вопросов с картинками" })}</li>
              <li>{S({ de: "Fehler-Drill & Wiederholung", en: "Mistake drill & spaced review", uk: "Розбір помилок і повторення", ar: "تدريب الأخطاء والمراجعة", tr: "Hata çalışması ve tekrar", ru: "Разбор ошибок и повторение" })}</li>
            </ul>
            <p className="mt-4 text-sm font-semibold text-[var(--accent-text)]">{S({ de: "Weniger als die Gebühr für einen einzigen Versuch (25 €).", en: "Less than the fee for a single attempt (€25).", uk: "Менше за оплату однієї спроби (25 €).", ar: "أقل من رسوم محاولة واحدة (25 €).", tr: "Tek bir denemenin ücretinden (25 €) daha az.", ru: "Меньше оплаты одной попытки (25 €)." })}</p>
          </div>
        </div>
      </section>

      {/* Setup */}
      <section id="setup" className="scroll-mt-24 rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <h2 className="serif text-3xl font-bold tracking-tight">{t.onboardTitle}</h2>
        <p className="mt-2 leading-relaxed text-[var(--dim)]">{t.onboardSub}</p>
        <label className="mt-6 block font-semibold" htmlFor="onboard-state">{t.chooseState}</label>
        <select id="onboard-state" value={bl} onChange={(e) => setBl(e.target.value)} className="mt-1 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-lg">
          {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <div className="mt-5 font-semibold">{t.chooseLang}</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {LANGS.map((x) => (
            <button key={x.code} type="button" aria-pressed={lang === x.code} onClick={() => onLang(x.code)}
              className={`rounded-full px-4 py-2.5 font-semibold ${lang === x.code ? "bg-[var(--text)] text-[var(--bg)]" : "bg-[var(--surface)] border border-[var(--border)]"}`}>{x.native}</button>
          ))}
        </div>
        <label className="mt-5 block font-semibold" htmlFor="onboard-date">{t.examDate}</label>
        <input id="onboard-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" />
        <button type="button" onClick={() => onDone(bl, lang, date || null)}
          className="mt-6 w-full rounded-3xl bg-[var(--accent)] p-5 text-xl font-bold text-[var(--on-accent)]">{t.startLearning} →</button>
      </section>

      {/* FAQ teaser */}
      <section>
        <h2 className="serif text-3xl font-bold tracking-tight">{S({ de: "Häufige Fragen", en: "Common questions", uk: "Поширені запитання", ar: "أسئلة شائعة", tr: "Sık sorulan sorular", ru: "Частые вопросы" })}</h2>
        <div className="mt-5 space-y-3">
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <summary className="cursor-pointer font-bold">{q}</summary>
              <p className="mt-2 leading-relaxed text-[var(--dim)]">{a}</p>
            </details>
          ))}
        </div>
      </section>
      <p className="text-xs text-[var(--dim)]">{t.disclaimer}</p>
    </div>
  );
}

function highlightNegation(text: string) {
  const parts = text.split(/(nicht|kein\w*|keine\w*)/i);
  return parts.map((p, i) => /^(nicht|kein)/i.test(p)
    ? <mark key={i} className="rounded bg-[var(--gold-bg)] px-0.5 text-black">{p}</mark> : <span key={i}>{p}</span>);
}

function QuestionCard({ t, sq, picked, reveal, lang, bookmarked, onBookmark, onPick, onPictureCoach }: {
  t: Dict; sq: SessionQ; picked: number | null; reveal: boolean;
  lang: Lang; bookmarked: boolean; onBookmark: (b: boolean) => void; onPick: (pos: number) => void;
  onPictureCoach?: () => void;
}) {
  const negation = /\b(nicht|kein)/i.test(sq.q.text);
  const pic = sq.q.picture ? getPicture(sq.q) : null;
  const isImageOptions = pic !== null && (pic.kind === "bild" || pic.kind === "ballot");
  const [zoom, setZoom] = useState<{ label: string; node: ReactNode } | null>(null);
  const explanationText = useExplanation(sq.q.id, lang, reveal);
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--dim)]">
          {sq.q.section === "state" ? sq.q.state : t.general} · {t.question} {sq.q.n}{sq.q.picture ? ` · 🖼️ ${t.pictureQ}` : ""}
        </span>
        <button type="button" aria-pressed={bookmarked} onClick={() => onBookmark(!bookmarked)}
          className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${bookmarked ? "bg-[var(--gold-bg)] text-black" : "bg-[var(--surface2)]"}`}>
          {bookmarked ? t.bookmarked : `☆ ${t.bookmark}`}
        </button>
      </div>
      <p className="serif mt-3 text-left text-2xl font-bold leading-snug" dir="ltr" lang="de">{highlightNegation(sq.q.text)}</p>
      {negation && <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm font-semibold">⚠️ {t.negationHint}</p>}
      {sq.q.picture && pic && (pic.kind === "stem" || pic.kind === "map") && (
        <div className="mt-3">
          <button type="button" onClick={() => setZoom(pic.images[0] as { label: string; node: ReactNode })}
            className="block w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3" aria-label={`${pic.images[0]?.label} – ${t.enlarge}`}>
            {pic.images[0]?.node}
          </button>
          <p className="mt-2 text-sm">{t.pictureNote}</p>
        </div>
      )}
      {sq.q.picture && !pic && (
        <p className="mt-3 rounded-2xl border border-[var(--accent)] bg-[var(--red-bg)] p-4 text-sm font-semibold" role="alert">
          {t.pictureMissing}
        </p>
      )}
      {isImageOptions ? (
        <div className="mt-4 grid grid-cols-2 gap-3" dir="ltr" role="radiogroup" aria-label={sq.q.text}>
          {sq.order.map((optIdx, pos) => {
            const img = pic.images[optIdx];
            const isCorrect = optIdx === sq.q.correct;
            const isPicked = picked === pos;
            const cls = reveal && isCorrect ? "border-[var(--green)] bg-[var(--green-bg)]"
              : reveal && isPicked && !isCorrect ? "border-[var(--accent)] bg-[var(--red-bg)]"
              : isPicked ? "border-[var(--text)] bg-[var(--surface2)]"
              : "border-[var(--border)] bg-[var(--surface)]";
            return (
              <div key={pos} className={`rounded-2xl border-2 p-2 ${cls}`}>
                <button type="button" role="radio" aria-checked={isPicked} disabled={reveal}
                  onClick={() => onPick(pos)}
                  className="flex w-full flex-col items-center gap-2 p-1 text-center"
                  aria-label={`${img?.label ?? ""} – ${"ABCD"[pos]}`}>
                  <span className="pointer-events-none flex justify-center [&_svg]:h-24 [&_svg]:w-auto [&_div]:scale-90">{img?.node}</span>
                  <span className="flex items-center gap-2 text-[15px] font-bold">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface2)]" aria-hidden>
                      {reveal && isCorrect ? "✓" : reveal && isPicked ? "✗" : "ABCD"[pos]}
                    </span>
                    {img?.label}
                  </span>
                </button>
                <button type="button" onClick={() => setZoom(img as { label: string; node: ReactNode })}
                  className="mx-auto mt-1 block rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold">🔍 {img?.label}</button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 space-y-2.5" dir="ltr" role="radiogroup" aria-label={sq.q.text}>
          {sq.order.map((optIdx, pos) => {
            const isCorrect = optIdx === sq.q.correct;
            const isPicked = picked === pos;
            const cls = reveal && isCorrect ? "border-[var(--green)] bg-[var(--green-bg)]"
              : reveal && isPicked && !isCorrect ? "border-[var(--accent)] bg-[var(--red-bg)]"
              : isPicked ? "border-[var(--text)] bg-[var(--surface2)]"
              : "border-[var(--border)] bg-[var(--surface)]";
            return (
              <button key={pos} type="button" role="radio" aria-checked={isPicked} disabled={reveal}
                onClick={() => onPick(pos)}
                className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left text-[17px] font-medium ${cls}`}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] font-bold" aria-hidden>
                  {reveal && isCorrect ? "✓" : reveal && isPicked ? "✗" : "ABCD"[pos]}
                </span>
                <span lang="de">{sq.q.options[optIdx]}</span>
              </button>
            );
          })}
        </div>
      )}
      {sq.q.picture && pic && (
        <p className="mt-3 text-xs text-[var(--dim)]">{t.pictureCredit}
          {onPictureCoach && <> <button type="button" onClick={onPictureCoach} className="font-bold underline">🖼️ {t.pictureCoach} →</button></>}
        </p>
      )}
      {zoom && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={zoom.label} onClick={() => setZoom(null)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-4 text-center text-black" onClick={(e) => e.stopPropagation()}>
            <p className="font-bold">{zoom.label}</p>
            <div className="mt-3 flex justify-center [&_svg]:h-72 [&_svg]:w-auto [&_div]:scale-100">{zoom.node}</div>
            <button type="button" onClick={() => setZoom(null)} className="mt-4 rounded-2xl bg-black px-5 py-3 font-bold text-white">✕ {t.close}</button>
          </div>
        </div>
      )}
      {reveal && (
        <div className="mt-4" role="status">
          <p className="serif text-xl font-bold">
            {picked != null && sq.order[picked] === sq.q.correct ? t.right : `${t.wrong} ${t.correctAnswer}: ${sq.q.options[sq.q.correct]}`}
          </p>
          {explanationText && (
            <div className="mt-3 rounded-2xl border border-[var(--green)] bg-[var(--green-bg)] p-4">
              <p className="text-sm"><strong>{t.explanation}:</strong> {explanationText}</p>
            </div>
          )}
          <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-sm"><strong>{t.keyword}:</strong> <span lang="de">{keywordFor(sq.q.text, sq.q.options[sq.q.correct])}</span></p>
            <p className="mt-1 text-sm text-[var(--dim)]">{t.keywordHint}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function LearnSession({ t, lang, unlocked, onPaywall, onPictureCoach, session, label, idx, picked, rightCount, bookmarks, topicLabel, onPick, onNext, onBookmark, onRestart, onHome }: {
  t: Dict; lang: Lang; unlocked: boolean; onPaywall: () => void; onPictureCoach: () => void;
  session: SessionQ[]; label: string; idx: number; picked: number | null;
  rightCount: number; bookmarks: string[]; topicLabel: (topic: string) => string;
  onPick: (pos: number) => void; onNext: () => void; onBookmark: (id: string, b: boolean) => void;
  onRestart: () => void; onHome: () => void;
}) {
  if (idx >= session.length) {
    return (
      <div className="py-10 text-center">
        <div className="text-6xl" aria-hidden>🎉</div>
        <h2 className="serif mt-3 text-3xl font-bold">{t.sessionDone}</h2>
        <p className="mt-2 text-lg">{rightCount}/{session.length} {t.sessionScore}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={onRestart} className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">{t.again}</button>
          <button type="button" onClick={onHome} className="rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)]">{t.home}</button>
          {!unlocked && (
            <button type="button" onClick={onPaywall} className="rounded-2xl border-2 border-[var(--gold)] bg-[var(--surface)] px-5 py-3 font-bold">⭐ {t.proTitle}</button>
          )}
        </div>
      </div>
    );
  }
  const sq = session[idx] as SessionQ;
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="font-bold">{label}</span>
        <span className="text-sm text-[var(--dim)]">{idx + 1}/{session.length} · {topicLabel(sq.q.topic)}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]">
        <div className="h-full bg-[var(--green)] transition-all" style={{ width: `${(idx / session.length) * 100}%` }} />
      </div>
      <QuestionCard key={`${sq.q.id}-${lang}`} t={t} sq={sq} picked={picked} reveal={picked != null} lang={lang} onPictureCoach={onPictureCoach}
        bookmarked={bookmarks.includes(sq.q.id)} onBookmark={(b) => onBookmark(sq.q.id, b)} onPick={onPick} />
      {picked != null && (
        <button type="button" onClick={onNext} className="mt-5 w-full rounded-3xl bg-[var(--accent)] p-4 text-lg font-bold text-[var(--on-accent)]">
          {idx + 1 >= session.length ? t.finish : `${t.next} →`}
        </button>
      )}
    </div>
  );
}

function MockHistory({ t, mocks }: { t: Dict; mocks: { id: number; score: number; bundesland: string; createdAt: string }[] }) {
  return (
    <section className="mt-7">
      <h2 className="serif text-2xl font-bold">{t.mockHistory}</h2>
      {mocks.length === 0 ? <p className="mt-2 text-[var(--dim)]">{t.noMocks}</p> : (
        <div className="mt-3 space-y-2">
          {mocks.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <span className={`serif text-2xl font-bold ${m.score >= 17 ? "text-[var(--green)]" : "text-[var(--accent-text)]"}`}>{m.score}/33</span>
              <span className="flex-1 text-sm text-[var(--dim)]">{m.bundesland} · {new Date(m.createdAt).toLocaleDateString()}</span>
              <span className="font-semibold">{m.score >= 17 ? "✓" : "✗"}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function ResetButton({ t, onReset }: { t: Dict; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div className="mt-6 flex gap-3">
      <button type="button" onClick={() => { onReset(); setConfirm(false); }} className="rounded-2xl bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)]">{t.resetConfirm}</button>
      <button type="button" onClick={() => setConfirm(false)} className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">{t.back}</button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirm(true)} className="mt-6 rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">{t.reset}</button>
  );
}
const FAQS: Record<Lang, [string, string][]> = {
  de: [
    ["Wie läuft der Test?", "33 Fragen (30 allgemeine + 3 aus deinem Bundesland), 60 Minuten, 4 Antworten, genau 1 richtig. Ab 17 richtigen Antworten bestanden (Einbürgerung). Gebühr: 25 € pro Versuch, Wiederholung möglich. Papier-Test, beaufsichtigt, nur auf Deutsch – kein Online-Test, kein Wörterbuch/Handy."],
    ["310 oder 460 Fragen?", "Für dich zählen 310: 300 allgemeine + die 10 deines Bundeslandes. 460 ist der ganze Katalog (300 + 16×10). Die anderen 150 Landesfragen kommen bei dir nie dran. Alle Fragen sind vorher öffentlich bekannt – erkenne die deutsche Formulierung wieder, lerne nicht Antwort-Buchstaben (die Reihenfolge wird gemischt)."],
    ["15 oder 17 richtig?", "15/33 besteht den Orientierungskurs-Test „Leben in Deutschland“. Für die Einbürgerung brauchst du 17/33. Ein LiD-Ergebnis mit 15–16 beweist die Kenntnisse für die Einbürgerung nicht. Ziele im Mock auf 25+, nicht knapp 17."],
    ["Brauche ich B1?", "Ja – B1 Deutsch ist eine eigene Voraussetzung für die Einbürgerung. Der Test ersetzt B1 nicht, und B1 ersetzt den Test nicht. 55,0 % erreichten 2025 B1 im DTZ (Bestleistung je Person, nicht erster Versuch; seit 1. Nov. 2026 gelten strengere Regeln) – Sprache ist der eigentliche Filter, der Test selbst ist in 2–4 Wochen lernbar (alle 310 Fragen kostenlos)."],
    ["Bildfragen?", "13 deiner 310 Fragen haben Bilder (11 allgemeine + 2 Bundesland: Wappen + Lage auf der Karte). Alle Bilder siehst du direkt hier in der App – gezeichnete Flaggen, Wappen, Stimmzettel und Karte, tippe zum Vergrößern. Die Originale stehen im offiziellen BAMF-Katalog (Stand 07.05.2025)."],
    ["Fallen: „nicht / kein“, Paare, Daten", "Negationen („Was ist kein Merkmal unserer Demokratie?“), verwechselbare Paare (Bundestag/Bundesrat, Bundeskanzler/Bundespräsident, Erst-/Zweitstimme) und Daten (23. Mai 1949 Grundgesetz, 1961 Mauerbau, 1989 Mauerfall, 1990 Wiedervereinigung) sind die häufigsten Fehler. Bundesland-Fragen zuletzt vergessen = Punkte verschenkt: 3 von 33 aus nur 10 Fragen."],
    ["Anmeldung & Ergebnis", "Anmeldung bei einer BAMF-Prüfstelle (meist Volkshochschule), Foto-Ausweis mitbringen. Termine in Großstädten oft 1–4 Monate Wartezeit; die Bescheinigung per Post kann über 2 Monate dauern – plane Puffer ein."],
    ["Mythen", "3-Jahres-Schnellweg: abgeschafft am 30.10.2025 – jetzt 5 Jahre (§10), Ehepartner von Deutschen weiterhin 3 Jahre (§9). „98,7 % bestehen“ ist von 2008/09; bester Wert: 85,6 % ≥17 (LiD 2025). Test geht nicht online und nicht auf Englisch."],
    ["Wechselt der Bundespräsident?", "Frage 75 fragt nach dem Bundespräsidenten (Frank-Walter Steinmeier). Sein Nachfolger wird am 30. Januar 2027 gewählt und tritt am 19. März 2027 an – diese Frage wird dann aktualisiert. Stand: 21.12.2026."],
    ["Wie nutze ich Pro auf bis zu 5 Geräten?", "Ein Kauf gilt für bis zu 5 Geräte. Voraussetzung: Jedes Gerät muss mit derselben Apple-ID (iPhone / iPad) oder demselben Google-Konto (Android) angemeldet sein, mit der/dem gekauft wurde. Auf dem neuen Gerät: BuergerPass öffnen → Einstellungen → „Anderes Gerät verbinden“ → QR-Code vom ersten Gerät scannen, oder „Kauf wiederherstellen“ tippen. Das 6. Gerät bleibt gesperrt – altes Gerät unter Einstellungen → Deine Geräte entfernen, dann kann ein neues dazu. Kein Konto in der App, keine zweite Zahlung. Ein Kauf im App Store gilt nur auf Apple-Geräten, ein Kauf bei Google Play nur auf Android-Geräten."],
  ],
  en: [
    ["How does the test work?", "33 questions (30 general + 3 from your Bundesland), 60 minutes, 4 answers, exactly 1 correct. 17+ correct = pass (citizenship). Fee: €25 per attempt, retakes allowed. Paper test, supervised, German only – no online test, no dictionary/phone."],
    ["310 or 460 questions?", "310 count for you: 300 general + your Bundesland's 10. 460 is the whole catalogue (300 + 16×10); the other 150 state questions never appear for you. All questions are public in advance – recognise the German wording, don't memorise answer letters (order is shuffled)."],
    ["15 or 17 correct?", "15/33 passes the orientation-course test “Leben in Deutschland”. Citizenship needs 17/33; a LiD result of 15–16 does not prove the knowledge for citizenship. Aim for 25+ on mocks, not a bare 17."],
    ["Do I need B1?", "Yes – B1 German is a separate citizenship requirement. The test doesn't replace B1 and B1 doesn't replace the test. 55.0% reached B1 in the DTZ in 2025 (best result per person, not first attempt; stricter rules since 1 Nov 2026) – language is the real filter; the test itself is learnable in 2–4 weeks (all 310 questions free)."],
    ["Picture questions?", "13 of your 310 questions have pictures (11 general + 2 Bundesland: coat of arms + location on the map). Practise them in the in-app Picture Coach — with drawn flags, coats of arms, ballot papers and a map. The real pictures are in the official BAMF catalogue (linked)."],
    ["Traps: “nicht / kein”, pairs, dates", "Negations (“What is NOT a feature of our democracy?”), confusable pairs (Bundestag/Bundesrat, Chancellor/President, first/second vote) and dates (23 May 1949 Basic Law, 1961 Wall built, 1989 Wall fell, 1990 reunification) are the most common mistakes. Forgetting the Bundesland questions wastes points: 3 of 33 from just 10 questions."],
    ["Registration & result", "Register at a BAMF test centre (usually a Volkshochschule), bring photo ID. Appointments in big cities often mean 1–4 months' wait; the certificate by post can take over 2 months – plan buffer time."],
    ["Myths", "3-year fast track: abolished 30 Oct 2025 – now 5 years (§10), spouses of Germans still 3 years (§9). “98.7% pass” is from 2008/09; best figure: 85.6% scored ≥17 (LiD 2025). The test is not online and not in English."],
    ["Does the Federal President change?", "Question 75 asks about the Federal President (Frank-Walter Steinmeier). His successor is elected on 30 January 2027 and takes office on 19 March 2027 — this question will be updated then. As of 21 Dec 2026."],
    ["How do I use Pro on up to 5 devices?", "One purchase works on up to 5 devices. Requirement: every device must be signed in with the same Apple ID (iPhone / iPad) or the same Google account (Android) that bought it. On the new device: open BuergerPass → Settings → “Connect another device” → scan the QR code from the first device, or tap “Restore purchase”. A 6th device stays locked — remove an old device under Settings → Your devices, then a new one can join. No account in the app, no second payment. An App Store purchase works only on Apple devices, a Google Play purchase only on Android devices."],
  ],
  uk: [
    ["Як проходить тест?", "33 питання (30 загальних + 3 вашої землі), 60 хвилин, 4 відповіді, рівно 1 правильна. Від 17 правильних – складено (громадянство). Оплата: 25 € за спробу, можна перескладати. Паперовий тест під наглядом, лише німецькою – не онлайн, без словника/телефону."],
    ["310 чи 460 питань?", "Для вас важливі 310: 300 загальних + 10 вашої землі. 460 – увесь каталог (300 + 16×10); інші 150 питань земель у вас ніколи не з'являться. Усі питання відомі заздалегідь – впізнавайте німецьке формулювання, не вчіть літери відповідей (порядок перемішують)."],
    ["15 чи 17 правильних?", "15/33 – це складено для тесту орієнтаційного курсу «Leben in Deutschland». Для громадянства потрібно 17/33; результат LiD 15–16 знань для громадянства не доводить. Цільтеся у 25+ у пробних, не ледь 17."],
    ["Чи потрібен B1?", "Так – німецька B1 є окремою умовою громадянства. Тест не замінює B1, а B1 не замінює тест. 55,0 % досягли B1 у DTZ 2025 року (найкращий результат на особу, не перша спроба; з 1 листопада 2026 діють суворіші правила) – мова є справжнім фільтром; сам тест можна вивчити за 2–4 тижні (усі 310 питань безкоштовно)."],
    ["Питання з картинками?", "13 із ваших 310 питань мають картинки (11 загальних + 2 землі: герб + розташування на карті). Тренуйте їх у Тренері картинок у застосунку — з намальованими прапорами, гербами, бюлетенями та картою. Справжні зображення — в офіційному каталозі BAMF (посилання)."],
    ["Пастки: «nicht / kein», пари, дати", "Заперечення («Що НЕ є ознакою нашої демократії?»), схожі пари (Bundestag/Bundesrat, канцлер/президент, перший/другий голос) і дати (23 травня 1949 Основний закон, 1961 будівництво стіни, 1989 падіння стіни, 1990 возз'єднання) – найчастіші помилки. Забути питання землі – втратити бали: 3 з 33 лише з 10 питань."],
    ["Реєстрація та результат", "Реєстрація в екзаменаційному центрі BAMF (зазвичай Volkshochschule), візьміть документ із фото. У великих містах очікування часто 1–4 місяці; свідоцтво поштою може йти понад 2 місяці – плануйте запас часу."],
    ["Міфи", "Швидкий шлях за 3 роки: скасовано 30.10.2025 – тепер 5 років (§10), подружжя німців і далі 3 роки (§9). «98,7 % складають» – дані 2008/09; найкращий показник: 85,6 % набрали ≥17 (LiD 2025). Тест не онлайн і не англійською."],
    ["Чи змінюється федеральний президент?", "Питання 75 — про федерального президента (Франк-Вальтер Штайнмаєр). Його наступника оберуть 30 січня 2027 року, він приступить 19 березня 2027 року — питання тоді оновлять. Станом на 21.12.2026."],
    ["Як користуватися Pro на 5 пристроях?", "Одна покупка діє на 5 пристроях. Умова: кожен пристрій має бути ввійдений з тим самим Apple ID (iPhone / iPad) або обліковим записом Google (Android), з якого було куплено. На новому пристрої: відкрийте BuergerPass → Налаштування → «Підключити інший пристрій» → відскануйте QR-код з першого пристрою або натисніть «Відновити покупку». 6-й пристрій залишиться заблокованим — видаліть старий пристрій у Налаштування → Ваші пристрої, тоді зможе приєднатися новий. Обліковий запис у застосунку не потрібен, друга оплата не потрібна. Покупка в App Store діє лише на пристроях Apple, покупка в Google Play — лише на Android."],
  ],
  ar: [
    ["كيف يجري الاختبار؟", "33 سؤالاً (30 عاماً + 3 من ولايتك)، 60 دقيقة، 4 إجابات، واحدة صحيحة فقط. من 17 إجابة صحيحة: ناجح (للجنسية). الرسوم: 25 € لكل محاولة، ويمكن الإعادة. اختبار ورقي بإشراف، بالألمانية فقط – ليس عبر الإنترنت، بدون قاموس/هاتف."],
    ["310 أم 460 سؤالاً؟", "يهمّك 310: 300 عام + 10 أسئلة ولايتك. 460 هو الكتالوج كاملاً (300 + 16×10)؛ أسئلة الولايات الأخرى الـ150 لن تظهر لك أبداً. كل الأسئلة معروفة مسبقاً – تعرّف على الصياغة الألمانية، ولا تحفظ حروف الإجابات (الترتيب يُخلط)."],
    ["15 أم 17 صحيحة؟", "15/33 تعني النجاح في اختبار دورة التوجيه «Leben in Deutschland». الجنسية تحتاج 17/33؛ نتيجة LiD بـ15–16 لا تثبت المعرفة للجنسية. استهدف 25+ في التجريبي، لا 17 بالكاد."],
    ["هل أحتاج B1؟", "نعم – الألمانية B1 شرط مستقل للجنسية. الاختبار لا يعوّض B1 وB1 لا يعوّض الاختبار. 55,0٪ فقط بلغوا B1 في DTZ عام 2025 (أفضل نتيجة لكل شخص، وليست المحاولة الأولى؛ قواعد أشد منذ 1 تشرين الثاني 2026) – اللغة هي المرشّح الحقيقي؛ الاختبار نفسه يمكن تعلّمه في 2–4 أسابيع (كل الأسئلة الـ310 مجاناً)."],
    ["أسئلة الصور؟", "13 من أسئلتك الـ310 لها صور (11 عاماً + 2 للولاية: الشعار + الموقع على الخريطة). تدرّب عليها في مدرب الصور داخل التطبيق — بأعلام وشعارات وأوراق اقتراع وخريطة مرسومة. الصور الحقيقية في كتالوج BAMF الرسمي (رابط)."],
    ["فخاخ: «nicht / kein» والأزواج والتواريخ", "النفي («ما الذي ليس سمة لديمقراطيتنا؟») والأزواج المتشابهة (Bundestag/Bundesrat، المستشار/الرئيس، الصوت الأول/الثاني) والتواريخ (23 مايو 1949 القانون الأساسي، 1961 بناء الجدار، 1989 سقوط الجدار، 1990 إعادة التوحيد) هي الأخطاء الأكثر شيوعاً. نسيان أسئلة الولاية يضيّع النقاط: 3 من 33 من 10 أسئلة فقط."],
    ["التسجيل والنتيجة", "التسجيل في مركز اختبار BAMF (عادة Volkshochschule)، وأحضر بطاقة هوية بصورة. المواعيد في المدن الكبرى غالباً بعد 1–4 أشهر؛ الشهادة بالبريد قد تستغرق أكثر من شهرين – خطّط لوقت احتياطي."],
    ["خرافات", "المسار السريع 3 سنوات: أُلغي في 30.10.2025 – الآن 5 سنوات (§10)، وأزواج الألمان ما زالوا 3 سنوات (§9). «98,7٪ ينجحون» من 2008/09؛ أفضل رقم: 85,6٪ سجّلوا ≥17 (LiD 2025). الاختبار ليس عبر الإنترنت وليس بالإنجليزية."],
    ["هل يتغير الرئيس الاتحادي؟", "السؤال 75 يسأل عن الرئيس الاتحادي (فرانك-فالتر شتاينماير). يُنتخب خلفه في 30 كانون الثاني 2027 ويتولى المنصب في 19 آذار 2027 — وسيُحدَّث هذا السؤال حينها. حتى 21 كانون الأول 2026."],
    ["كيف أستخدم Pro على 5 أجهزة؟", "عملية شراء واحدة تعمل على 5 أجهزة. الشرط: يجب تسجيل دخول كل جهاز بنفس Apple ID (آيفون/آيباد) أو نفس حساب Google (أندرويد) الذي تم الشراء به. على الجهاز الجديد: افتح BuergerPass ← الإعدادات ← «توصيل جهاز آخر» ← امسح رمز QR من الجهاز الأول، أو اضغط «استعادة الشراء». الجهاز السادس يبقى مقفلاً — احذف جهازاً قديماً من الإعدادات ← أجهزتك، ثم يمكن لجهاز جديد الانضمام. لا حاجة لحساب في التطبيق، ولا دفعة ثانية. شراء App Store يعمل فقط على أجهزة Apple، وشراء Google Play فقط على أجهزة Android."],
  ],
  tr: [
    ["Test nasıl oluyor?", "33 soru (30 genel + eyaletinden 3), 60 dakika, 4 cevap, tam 1 doğru. 17 ve üzeri doğru: başarılı (vatandaşlık). Ücret: deneme başına 25 €, tekrar mümkün. Kağıt test, gözetimli, sadece Almanca – online değil, sözlük/telefon yok."],
    ["310 mu 460 soru mu?", "Senin için 310 önemli: 300 genel + eyaletinin 10 sorusu. 460 tüm katalog (300 + 16×10); diğer 150 eyalet sorusu sana asla çıkmaz. Tüm sorular önceden belli – Almanca ifadeyi tanı, cevap harflerini ezberleme (sıra karıştırılır)."],
    ["15 mi 17 doğru mu?", "15/33, oryantasyon kursu testi „Leben in Deutschland“ı geçer. Vatandaşlık için 17/33 gerekir; 15–16 LiD sonucu vatandaşlık bilgisini kanıtlamaz. Denemede 25+ hedefle, zar zor 17 değil."],
    ["B1 gerekli mi?", "Evet – B1 Almanca vatandaşlık için ayrı bir şart. Test B1'in yerini tutmaz, B1 de testin yerini tutmaz. 2025'te DTZ'de sadece %55,0 B1'e ulaştı (kişi başına en iyi sonuç, ilk deneme değil; 1 Kasım 2026'dan beri daha sıkı kurallar) – asıl filtre dil; testin kendisi 2–4 haftada öğrenilebilir (310 sorunun tamamı ücretsiz)."],
    ["Resimli sorular?", "310 sorunun 13'ü resimli (11 genel + 2 eyalet: arma + haritadaki konum). Uygulamadaki Resim Antrenörü'nde çalış — çizilmiş bayraklar, armalar, oy pusulaları ve haritayla. Gerçek görseller resmi BAMF kataloğunda (bağlantı var)."],
    ["Tuzaklar: „nicht / kein“, çiftler, tarihler", "Olumsuzlar („Demokrasimizin özelliği OLMAYAN nedir?“), karışan çiftler (Bundestag/Bundesrat, Başbakan/Cumhurbaşkanı, birinci/ikinci oy) ve tarihler (23 Mayıs 1949 Anayasa, 1961 Duvar'ın inşası, 1989 Duvar'ın yıkılışı, 1990 birleşme) en sık hatalar. Eyalet sorularını unutmak puan kaybettirir: 33 sorunun 3'ü sadece 10 sorudan."],
    ["Kayıt ve sonuç", "Kayıt BAMF sınav merkezinde (genellikle Volkshochschule), fotoğraflı kimlik getir. Büyük şehirlerde randevu çoğu zaman 1–4 ay bekleme; posta ile belge 2 aydan uzun sürebilir – zaman payı bırak."],
    ["Efsaneler", "3 yıllık hızlı yol: 30.10.2025'te kaldırıldı – şimdi 5 yıl (§10), Almanların eşleri hâlâ 3 yıl (§9). „%98,7 geçiyor“ 2008/09 verisi; en iyi değer: %85,6 ≥17 aldı (LiD 2025). Test online değil ve İngilizce değil."],
    ["Cumhurbaşkanı değişir mi?", "75. soru Federal Cumhurbaşkanı'nı soruyor (Frank-Walter Steinmeier). Halefi 30 Ocak 2027'de seçilecek ve 19 Mart 2027'de göreve başlayacak — bu soru o zaman güncellenecek. 21.12.2026 itibarıyla."],
    ["Pro'yu 5 cihazda nasıl kullanırım?", "Bir satın alma 5 cihazda geçerlidir. Şart: her cihaz, satın alımın yapıldığı aynı Apple ID (iPhone / iPad) veya aynı Google hesabı (Android) ile giriş yapmış olmalıdır. Yeni cihazda: BuergerPass'ı aç → Ayarlar → “Başka cihaz bağla” → ilk cihazdaki QR kodu tara veya “Satın alımı geri yükle”ye dokun. 6. cihaz kilitli kalır — eski cihazı Ayarlar → Cihazların bölümünden kaldır, sonra yeni cihaz katılabilir. Uygulamada hesap gerekmez, ikinci ödeme gerekmez. App Store satın alımı yalnızca Apple cihazlarda, Google Play satın alımı yalnızca Android cihazlarda geçerlidir."],
  ],
  ru: [
    ["Как проходит тест?", "33 вопроса (30 общих + 3 вашей земли), 60 минут, 4 ответа, ровно 1 верный. От 17 верных – сдано (гражданство). Оплата: 25 € за попытку, можно пересдавать. Бумажный тест под наблюдением, только по-немецки – не онлайн, без словаря/телефона."],
    ["310 или 460 вопросов?", "Для вас важны 310: 300 общих + 10 вашей земли. 460 – весь каталог (300 + 16×10); остальные 150 вопросов земель у вас никогда не появятся. Все вопросы известны заранее – узнавайте немецкую формулировку, не учите буквы ответов (порядок перемешивают)."],
    ["15 или 17 верных?", "15/33 – это сдано для теста ориентационного курса «Leben in Deutschland». Для гражданства нужно 17/33; результат LiD 15–16 знаний для гражданства не доказывает. Цельтесь в 25+ в пробных, не едва 17."],
    ["Нужен ли B1?", "Да – немецкий B1 является отдельным условием гражданства. Тест не заменяет B1, а B1 не заменяет тест. Только 55,0 % достигли B1 в DTZ в 2025 году (лучший результат на человека, не первая попытка; с 1 ноября 2026 действуют более строгие правила) – язык настоящий фильтр; сам тест можно выучить за 2–4 недели (все 310 вопросов бесплатно)."],
    ["Вопросы с картинками?", "13 из ваших 310 вопросов с картинками (11 общих + 2 земли: герб + расположение на карте). Тренируйте их в Тренере картинок в приложении — с нарисованными флагами, гербами, бюллетенями и картой. Настоящие изображения — в официальном каталоге BAMF (ссылка)."],
    ["Ловушки: «nicht / kein», пары, даты", "Отрицания («Что НЕ является признаком нашей демократии?»), похожие пары (Bundestag/Bundesrat, канцлер/президент, первый/второй голос) и даты (23 мая 1949 Основной закон, 1961 строительство стены, 1989 падение стены, 1990 воссоединение) – самые частые ошибки. Забыть вопросы земли – потерять баллы: 3 из 33 всего из 10 вопросов."],
    ["Регистрация и результат", "Регистрация в экзаменационном центре BAMF (обычно Volkshochschule), возьмите документ с фото. В крупных городах ожидание часто 1–4 месяца; свидетельство по почте может идти больше 2 месяцев – планируйте запас времени."],
    ["Мифы", "Быстрый путь за 3 года: отменён 30.10.2025 – теперь 5 лет (§10), супруги немцев по-прежнему 3 года (§9). «98,7 % сдают» – данные 2008/09; лучший показатель: 85,6 % набрали ≥17 (LiD 2025). Тест не онлайн и не на английском."],
    ["Сменяется ли федеральный президент?", "Вопрос 75 — о федеральном президенте (Франк-Вальтер Штайнмайер). Его преемника изберут 30 января 2027 года, он вступит в должность 19 марта 2027 года — вопрос тогда обновят. По состоянию на 21.12.2026."],
    ["Как использовать Pro на 5 устройствах?", "Одна покупка действует на 5 устройствах. Условие: каждое устройство должно быть вошедшим с тем же Apple ID (iPhone / iPad) или аккаунтом Google (Android), с которого была совершена покупка. На новом устройстве: откройте BuergerPass → Настройки → «Подключить другое устройство» → отсканируйте QR-код с первого устройства или нажмите «Восстановить покупку». 6-е устройство останется заблокированным — удалите старое устройство в Настройки → Ваши устройства, тогда сможет присоединиться новое. Аккаунт в приложении не нужен, вторая оплата не нужна. Покупка в App Store действует только на устройствах Apple, покупка в Google Play — только на Android."],
  ],
};

function Info({ t, lang }: { t: Dict; lang: Lang }) {
  const faqs = FAQS[lang];
  return (
    <div>
      <h1 className="serif text-4xl font-bold">{t.info}</h1>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
        {[["33", t.questionsWord], ["60", t.minutes], ["17", t.passMark], ["25 €", t.fee]].map(([v, l]) => (
          <div key={l} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <div className="serif text-2xl font-bold">{v}</div><div className="text-xs text-[var(--dim)]">{l}</div>
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        {faqs.map(([q, a]) => (
          <details key={q} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <summary className="cursor-pointer font-bold">{q}</summary>
            <p className="mt-2 leading-relaxed">{a}</p>
          </details>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={CATALOGUE_URL} target="_blank" rel="noreferrer" className="rounded-2xl bg-[var(--text)] px-5 py-3 font-bold text-[var(--bg)]">BAMF-Gesamtfragenkatalog (PDF) ↗</a>
        <a href={TESTCENTER_URL} target="_blank" rel="noreferrer" className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">BAMF Online-Testcenter ↗</a>
        <a href={TESTCENTER_URL} target="_blank" rel="noreferrer" className="rounded-2xl bg-[var(--surface2)] px-5 py-3 font-bold">Antwortschlüssel im BAMF Online-Testcenter prüfen ↗</a>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-[var(--dim)]">{t.disclaimer}</p>
    </div>
  );
}
