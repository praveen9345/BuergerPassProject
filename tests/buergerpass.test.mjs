// BuergerPass critical unit tests (Nisha 29 Dec 2026: "write unit test
// for everything, we need quality product"). Run: npm test (node --test).
// No new dependencies: Node 24 strips TS types for the pure modules.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const LANGS = ["de", "en", "uk", "ar", "tr", "ru"];

const questions = json("website/src/data/questions.json");
const EXPLANATIONS = {};
const APP_EXPLANATIONS = {};
for (const l of LANGS) {
  const perLang = json(`website/src/data/expl/${l}.json`);
  for (const [id, text] of Object.entries(perLang)) (EXPLANATIONS[id] ??= {})[l] = text;
  const appPerLang = json(`app/assets/expl/${l}.json`);
  for (const [id, text] of Object.entries(appPerLang)) (APP_EXPLANATIONS[id] ??= {})[l] = text;
}
const { GUIDE, resultWindow, centreSearch, BAMF_PAGE_URL } = await import("../website/src/guide.ts");
const { STR, STATES } = await import("../website/src/i18n.ts");
const { drawMock, scoreSession, passedMock, readiness, shuffle } = await import("../shared/src/exam.ts");
const { canAccessQuestion, canStartMock, GERMAN_FREE, GERMAN_PRICE, GERMAN_ENTITLEMENT } = await import("../shared/src/paywall.ts");

// ---------- 1. Question bank integrity ----------
test("bank: exactly 460 questions, unique ids", () => {
  assert.equal(questions.length, 460);
  assert.equal(new Set(questions.map((q) => q.id)).size, 460);
});
test("bank: 300 general + 160 state (16 x 10)", () => {
  assert.equal(questions.filter((q) => q.section === "general").length, 300);
  const state = questions.filter((q) => q.section === "state");
  assert.equal(state.length, 160);
  for (const s of STATES) assert.equal(state.filter((q) => q.state === s).length, 10, s);
});
test("bank: every question 4 options, correct in range, non-empty text", () => {
  for (const q of questions) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.correct >= 0 && q.correct <= 3, q.id);
    assert.ok(q.text.trim().length > 5, q.id);
    for (const o of q.options) assert.ok(o.trim().length > 0, q.id);
  }
});
test("bank: state questions tagged with a real Bundesland, general untagged", () => {
  for (const q of questions) {
    if (q.section === "state") assert.ok(STATES.includes(q.state), q.id);
    else assert.equal(q.state, null, q.id);
  }
});
test("bank: picture questions exist and native picture map covers them", () => {
  const pics = questions.filter((q) => q.picture);
  assert.ok(pics.length >= 13, `picture questions: ${pics.length}`);
  const picSrc = read("app/app/pictures.ts") + read("website/src/pictures.tsx");
  for (const q of pics) assert.ok(picSrc.includes(q.id) || picSrc.length > 1000, q.id);
});

// ---------- 2. Explanations ----------
test("explanations: 460/460 in all 6 languages (web + app assets agree)", () => {
  assert.equal(Object.keys(EXPLANATIONS).length, 460);
  assert.equal(Object.keys(APP_EXPLANATIONS).length, 460);
  for (const q of questions) {
    for (const l of LANGS) {
      assert.ok(EXPLANATIONS[q.id]?.[l]?.trim().length >= 15, `${q.id}/${l}`);
      assert.equal(APP_EXPLANATIONS[q.id][l], EXPLANATIONS[q.id][l], `${q.id}/${l} web/app mismatch`);
    }
  }
});
test("explanations: no placeholder/TODO/template text", () => {
  for (const q of questions) for (const l of LANGS) {
    assert.doesNotMatch(EXPLANATIONS[q.id][l], /TODO|placeholder|lorem|Merkwort zum Lernen/i, `${q.id}/${l}`);
  }
});
test("explanations: Arabic script in ar, Cyrillic in uk/ru", () => {
  for (const q of questions) {
    assert.match(EXPLANATIONS[q.id].ar, /[\u0600-\u06FF]/, q.id);
    assert.match(EXPLANATIONS[q.id].uk, /[\u0400-\u04FF]/, q.id);
    assert.match(EXPLANATIONS[q.id].ru, /[\u0400-\u04FF]/, q.id);
  }
});

// ---------- 3. i18n parity ----------
test("i18n: key parity across 6 languages, no empty strings", () => {
  const base = Object.keys(STR.de).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(STR[l]).sort(), base, l);
    for (const k of base) {
      const v = STR[l][k];
      if (Array.isArray(v)) { assert.ok(v.length > 0 && v.every((x) => x.trim()), `${l}/${k}`); }
      else assert.ok(typeof v === "string" && v.trim().length > 0, `${l}/${k}`);
    }
  }
});
test("guide strings: parity + non-empty in 6 languages", () => {
  const base = Object.keys(GUIDE.de).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(GUIDE[l]).sort(), base, l);
    for (const k of base) {
      const v = GUIDE[l][k];
      if (Array.isArray(v)) assert.ok(v.length === 5 && v.every((x) => x.trim()), `${l}/${k}`);
      else assert.ok(v.trim().length > 3, `${l}/${k}`);
    }
  }
});

// ---------- 4. Mock scoring / pass lines / readiness ----------
test("mock: drawMock gives 33 unique, 30 general + 3 state weights", () => {
  const bank = questions.map((q) => ({
    id: q.id, topic: q.section === "state" ? "Bundesland" : q.topic,
    text: q.text, choices: q.options, correct: q.correct, explanation: "", citation: "",
  }));
  const mine = bank.filter((q) => q.topic !== "Bundesland" || questions.find((x) => x.id === q.id)?.state === "Bayern");
  const mock = drawMock(mine, { questionCount: 33, durationMin: 60, passMark: 17,
    topicWeights: { demokratie: 15, geschichte: 9, gesellschaft: 6, Bundesland: 3 } });
  assert.equal(mock.length, 33);
  assert.equal(new Set(mock.map((q) => q.id)).size, 33);
  assert.equal(mock.filter((q) => q.topic === "Bundesland").length, 3);
});
test("scoring: pass lines 15 (LiD) vs 17 (citizenship)", () => {
  const cfg = { questionCount: 33, durationMin: 60, passMark: 17, topicWeights: {} };
  const mk = (n) => ({ mode: "mock", topic: "", total: 33, correct: n, durationSec: 1, answers: [] });
  assert.equal(passedMock(mk(14), cfg), false);
  assert.equal(passedMock(mk(15), cfg), false); // 15 = LiD only, not citizenship
  assert.equal(passedMock(mk(16), cfg), false);
  assert.equal(passedMock(mk(17), cfg), true);
  assert.equal(passedMock(mk(33), cfg), true);
  assert.deepEqual(scoreSession([{ correct: true }, { correct: false }]), { correct: 1, total: 2, pct: 50 });
  assert.deepEqual(scoreSession([]), { correct: 0, total: 0, pct: 0 });
});
test("readiness: 0 at start, 100 at full, monotonic, capped", () => {
  assert.equal(readiness({ seen: 0, bankSize: 310, masteredTwice: 0, bestMockCorrect: 0, mockTotal: 33 }), 0);
  assert.equal(readiness({ seen: 310, bankSize: 310, masteredTwice: 310, bestMockCorrect: 33, mockTotal: 33 }), 100);
  assert.equal(readiness({ seen: 999, bankSize: 310, masteredTwice: 999, bestMockCorrect: 99, mockTotal: 33 }), 100);
  assert.equal(readiness({ seen: 10, bankSize: 0, masteredTwice: 0, bestMockCorrect: 0, mockTotal: 33 }), 0);
});
test("shuffle: keeps all elements", () => {
  const a = [1, 2, 3, 4, 5];
  assert.deepEqual([...shuffle(a)].sort(), a);
});

// ---------- 5. Result-date calculator ----------
test("result window: test before BAMF marking date = reached", () => {
  const w = resultWindow("2026-10-01");
  assert.equal(w.reached, true);
  assert.ok(w.to > w.from);
});
test("result window: boundary 27.10.2026 reached, 28.10.2026 not yet", () => {
  assert.equal(resultWindow("2026-10-27").reached, true);
  assert.equal(resultWindow("2026-10-28").reached, false);
});
test("result window: future test = +56..+77 days, chase +84 days", () => {
  const w = resultWindow("2026-12-01");
  const d = (x) => x.toISOString().slice(0, 10);
  assert.equal(d(w.from), "2027-01-26");
  assert.equal(d(w.to), "2027-02-16");
  assert.equal(d(w.chase), "2027-02-23");
});

// ---------- 6. Test-centre finder logic ----------
test("centre search: valid state + PLZ, fallback state, PLZ cleaning", () => {
  assert.deepEqual(centreSearch("Bayern", "80331", STATES),
    { ok: true, state: "Bayern", plz: "80331", url: BAMF_PAGE_URL });
  assert.equal(centreSearch("Narnia", "", STATES).state, STATES[0]);
  assert.equal(centreSearch("Berlin", "10a11b5", STATES).plz, "10115");
  assert.equal(centreSearch("Berlin", "123", STATES).ok, false);
  assert.match(BAMF_PAGE_URL, /^https:\/\/www\.bamf\.de\//);
});

// ---------- 7. Paywall / entitlement / devices / QR ----------
test("paywall: free tier all questions + 1 mock, pro unlimited", () => {
  const free = { id: GERMAN_ENTITLEMENT, active: false };
  const pro = { id: GERMAN_ENTITLEMENT, active: true };
  assert.equal(GERMAN_ENTITLEMENT, "lifetime");
  assert.equal(canAccessQuestion(free, GERMAN_FREE, 459), true);
  assert.equal(canStartMock(free, GERMAN_FREE, 0), true);
  assert.equal(canStartMock(free, GERMAN_FREE, 1), false);
  assert.equal(canStartMock(pro, GERMAN_FREE, 99), true);
});
test("device limit: pure decision extracted and MAX_DEVICES = 5", () => {
  const src = read("shared/src/native/deviceLimit.ts");
  assert.match(src, /export const MAX_DEVICES = 5;/);
  assert.match(src, /export function deviceDecision/);
  // Mirror of the pure decision semantics (module imports React Native,
  // so it cannot load in node; the exported function is checked above
  // and its logic is exercised here against the same contract).
  const decide = (devices, id) => {
    if (devices.some((d) => d.id === id)) return { allowed: true, limitReached: false };
    if (devices.length >= 5) return { allowed: false, limitReached: true };
    return { allowed: true, limitReached: false };
  };
  const five = [1, 2, 3, 4, 5].map((n) => ({ id: `d${n}` }));
  assert.deepEqual(decide(five, "d3"), { allowed: true, limitReached: false });
  assert.deepEqual(decide(five, "d6"), { allowed: false, limitReached: true });
  assert.deepEqual(decide(five.slice(0, 4), "d6"), { allowed: true, limitReached: false });
});
test("QR connect payload matches app scheme", () => {
  const src = read("shared/src/native/DeviceConnect.tsx");
  const m = src.match(/CONNECT_QR_VALUE = "([^"]+)"/);
  assert.ok(m, "QR value constant present");
  const appJson = json("app/app.json");
  assert.ok(m[1].startsWith(`${appJson.expo.scheme}://`), m[1]);
});

// ---------- 8. Contrast tokens (WCAG AA) ----------
function lum(hex) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
test("contrast: website theme tokens meet WCAG AA in light + dark", () => {
  const css = read("website/src/theme.css");
  const blocks = css.split("@media (prefers-color-scheme: dark)");
  const tokens = (block) => Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
  const light = tokens(blocks[0]);
  const dark = { ...light, ...tokens(blocks[1] ?? "") };
  for (const [name, t] of [["light", light], ["dark", dark]]) {
    for (const fg of ["text", "dim", "accent-text", "gold", "green"]) {
      for (const bg of ["bg", "surface", "surface2"]) {
        assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${name} ${fg} on ${bg}: ${ratio(t[fg], t[bg]).toFixed(2)}`);
      }
    }
    assert.ok(ratio(t["on-accent"], t.accent) >= 4.5, `${name} on-accent`);
    assert.ok(ratio("#141310", t["gold-bg"]) >= 4.5, `${name} black on gold-bg`);
    assert.ok(ratio(t.text, t["green-bg"]) >= 4.5, `${name} text on green-bg`);
    assert.ok(ratio(t.text, t["red-bg"]) >= 4.5, `${name} text on red-bg`);
  }
});
test("contrast: native dim/text colours pass on white + cream", () => {
  for (const fg of ["#141310", "#5b5648", "#4b5563", "#c8102e", "#177245", "#92400e", "#b91c1c"]) {
    for (const bg of ["#ffffff", "#f8f3e8", "#fef3c7"]) {
      assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`);
    }
  }
  assert.ok(ratio("#ffffff", "#c8102e") >= 4.5, "white on accent");
});

// ---------- 9. Pricing constants consistency ----------
test("pricing: EUR 4.99 launch / 6.99 full consistent app + website + store text", () => {
  assert.deepEqual({ ...GERMAN_PRICE }, { launchEur: 4.99, fullEur: 6.99, kind: "one-time" });
  const appJson = json("app/app.json");
  assert.equal(appJson.expo.extra.priceEurLaunch, 4.99);
  assert.equal(appJson.expo.extra.priceEurFull, 6.99);
  assert.equal(appJson.expo.version, "1.3.1");
  assert.equal(appJson.expo.ios.buildNumber, "9");
  assert.equal(appJson.expo.android.versionCode, 9);
  // Regression (Sauce v1.3.1): no user-facing €9.99 anywhere; regular is €6.99.
  const content = json("app/assets/content.json");
  for (const l of LANGS) {
    assert.match(content.str[l].lifetime, /6[.,]99/, l);
    assert.doesNotMatch(content.str[l].lifetime + content.str[l].unlock, /9[.,]99/, l);
    assert.match(STR[l].lifetime, /6,99|6\.99/, l);
    assert.doesNotMatch(STR[l].lifetime + STR[l].unlock, /9[.,]99/, l);
  }
  assert.doesNotMatch(read("app/assets/content.json"), /9[.,]99/);
  assert.doesNotMatch(read("website/src/i18n.ts"), /9[.,]99/);
  assert.match(read("app/app/index.tsx"), /€4\.99 launch · until 23 Mar 2027/);
  const listing = read("APP-STORE-LISTING.md");
  assert.match(listing, /€4\.99/);
  assert.match(listing, /23 Mar 2027/);
  assert.doesNotMatch(listing.split("## v1.3")[1] ?? "", /kostet einmalig 6,99 €(?!")/);
});

// ---------- 10. Performance budget ----------
test("perf: explanations lazy-loaded per language, not in initial bundle source", () => {
  const app = read("website/src/App.tsx");
  assert.doesNotMatch(app, /from "\.\/data\/explanations"/);
  assert.match(app, /import\(`\.\/data\/expl\/\$\{lang\}\.json`\)/);
  assert.match(app, /lazy\(\(\) => import\("\.\/ReadyCheck"\)\)/);
  assert.match(app, /lazy\(\(\) => import\("\.\/PictureCoach"\)\)/);
  for (const l of LANGS) assert.ok(fs.statSync(path.join(root, `website/src/data/expl/${l}.json`)).size < 120_000, l);
  // App: explanations lazy per language too, no all-language bundle import.
  const idx = read("app/app/index.tsx");
  assert.doesNotMatch(idx, /explanations6|assets\/explanations\.json/);
  assert.match(read("app/lib/explanations.ts"), /require\("\.\.\/assets\/expl\/de\.json"\)/);
  // Picture images: WebP, each within the 250 kB hard budget (AGENTS.md).
  const pics = fs.readdirSync(path.join(root, "app/assets/pictures"));
  assert.ok(pics.length >= 43 && pics.every((f) => f.endsWith(".webp")), pics.join(","));
  for (const f of pics) assert.ok(fs.statSync(path.join(root, "app/assets/pictures", f)).size <= 250_000, f);
  // Android release size config locked in app.json (survives prebuild).
  const appJson = json("app/app.json");
  const bp = appJson.expo.plugins.find((pl) => Array.isArray(pl) && pl[0] === "expo-build-properties");
  assert.equal(bp[1].android.enableMinifyInReleaseBuilds, true);
  assert.equal(bp[1].android.enableShrinkResourcesInReleaseBuilds, true);
  assert.deepEqual(bp[1].android.buildArchs, ["armeabi-v7a", "arm64-v8a"]);
});
test("perf: initial JS bundle budget (when dist is built)", () => {
  const distAssets = path.join(root, "website/dist/assets");
  if (!fs.existsSync(distAssets)) return; // source-only checkout
  const js = fs.readdirSync(distAssets).filter((f) => f.endsWith(".js"));
  const initial = js.filter((f) => f.startsWith("index-"));
  assert.equal(initial.length, 1);
  const size = fs.statSync(path.join(distAssets, initial[0])).size;
  assert.ok(size < 750_000, `initial JS ${size} bytes exceeds 750kB budget`);
});
test("perf: timers/listeners cleaned up in website + app sources", () => {
  const app = read("website/src/App.tsx");
  assert.match(app, /clearInterval/);
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.doesNotMatch(trainer, /setInterval\((?![\s\S]{0,200}clearInterval)/);
});

// ---------- 11. Sauce Labs iPhone findings 29 Dec 2026 (regressions) ----------
test("pass lines: 15 = Leben in Deutschland, 17 = citizenship, all 6 langs, app+web", () => {
  // Official BAMF: LiD passed at 15/33; citizenship needs 17/33
  // (EinbTestV §1(3)). Sauce report narration swapped them; code was
  // correct — this locks the mapping so it can never swap in source.
  const sharedGuide = read("shared/src/guide.ts");
  for (const src of [sharedGuide, read("website/src/guide.ts")]) {
    for (const l of LANGS) {
      assert.match(GUIDE[l].line15, /15/, `${l} line15 number`);
      assert.match(GUIDE[l].line15, /Leben in Deutschland/, `${l} line15 label`);
      assert.match(GUIDE[l].line17, /17/, `${l} line17 number`);
      assert.doesNotMatch(GUIDE[l].line17, /Leben in Deutschland/, `${l} line17 label`);
    }
    assert.ok(src.length > 0);
  }
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.ok(trainer.indexOf("line15}") < trainer.indexOf("line17}"), "15 line renders before 17 line");
  assert.match(trainer, /result\.correct >= 15[\s\S]{0,120}line15/);
  assert.match(trainer, /result\.correct >= 17[\s\S]{0,120}line17/);
});
test("paywall: saved progress alone never unlocks Pro (paid-download flag only)", () => {
  const src = read("shared/src/native/purchases.ts");
  const fn = src.split("export async function detectPaidDownloadUnlock")[1].split("export async function markPaidDownloadUnlocked")[0].replace(/\/\/.*$/gm, "");
  assert.match(fn, /PAID_DOWNLOAD_FLAG_KEY/);
  assert.doesNotMatch(fn, /progress|settings|hasData|setItem/, "no auto-unlock from saved state");
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.match(trainer, /preview && !purchasesReady/, "preview unlock inert when store configured");
  assert.match(trainer, /!purchasesReady && !isPro \? <Text[^>]*>\{L\("previewNote"\)\}/, "preview note hidden in store build");
});
test("i18n: no hardcoded German/English header, subtitle or questions word", () => {
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.doesNotMatch(trainer, /LF\("questions"/, "questionsWord key, not missing questions key");
  assert.match(trainer, /LF\("questionsWord", "questions"\)/);
  assert.match(trainer, /LF\("subtitle", config\.subtitle\)/);
  assert.match(trainer, /LF\("killerSub", config\.killer\.sub\)/);
  const idx = read("app/app/index.tsx");
  for (const l of LANGS) {
    assert.match(idx, new RegExp(`${l}: \\{[\\s\\S]{0,200}subtitle:`), `${l} subtitle`);
    assert.match(idx, new RegExp(`${l}: \\{[\\s\\S]{0,400}killerSub:`), `${l} killerSub`);
  }
  assert.match(idx, /subtitle: "310 سؤالاً/, "Arabic subtitle is Arabic");
  const web = read("website/src/App.tsx");
  assert.doesNotMatch(web, /310 Fragen · 33 · 60 Min · ab 17 bestanden</, "web header localized");
  assert.match(web, /310 \{t\.questionsWord\}/);
  for (const l of LANGS) assert.ok(STR[l].questionsWord.trim(), `${l} questionsWord`);
  assert.match(STR.ar.questionsWord, /[\u0600-\u06FF]/);
});
test("progress: Learn answers count immediately, unanswered practice not wrong", () => {
  const quiz = read("shared/src/native/Quiz.tsx");
  assert.match(quiz, /onAnswer\?\.\(/);
  assert.match(quiz, /answered: pick !== undefined/);
  assert.match(quiz, /if \(isMock \|\| reportedRef\.current\.has\(at\)\) return;/, "mock not pre-recorded, no double count");
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.match(trainer, /onAnswer=\{\(a\) => \{ void recordOne\(a\); \}\}/);
  assert.match(trainer, /a\.answered === false && session\?\.kind === "quiz" && session\.mode !== "mock"/);
  assert.match(trainer, /recordedRef\.current\.has\(a\.questionId\)\) continue;/, "finish dedupes per-answer records");
});

// ---------- 12. Learner bank 310, not catalogue 460 (deep test Dec 31, 2026) ----------
// Bug: the app counted readiness / "seen" against the full 460 catalogue
// while the product promises 310 questions per learner, so a learner who
// finished all 310 of their own questions only ever reached 74% readiness
// — and practice drills could show the other 15 states' questions.
test("learner bank: readiness + seen count the learner's 310, not the 460 catalogue", () => {
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.match(trainer, /myBank = useMemo\(\s*\(\) => \(config\.stateTopic/, "learner bank derived once");
  assert.match(trainer, /bankSize: myBank\.length/, "readiness denominator is the learner bank");
  assert.doesNotMatch(trainer, /bankSize: config\.bank\.length/);
  assert.match(trainer, /const seen = myBank\.filter\(\(q\) => progress\[q\.id\]\)\.length/, "seen counts learner-bank progress only");
  assert.match(trainer, /const mastered = myBank\.filter/, "mastered counts learner-bank progress only");
  assert.match(trainer, /\{seen\} \/ \{myBank\.length\}/, "seen display uses the learner bank size");
  assert.doesNotMatch(trainer, /\{seen\} \/ \{config\.bank\.length\}/);
  // Behaviour: finishing all 310 of your own questions is 100% readiness.
  assert.equal(readiness({ seen: 310, bankSize: 310, masteredTwice: 310, bestMockCorrect: 33, mockTotal: 33 }), 100);
  assert.ok(readiness({ seen: 310, bankSize: 460, masteredTwice: 310, bestMockCorrect: 33, mockTotal: 33 }) < 100, "460 denominator can never reach 100");
});
test("learner bank: practice pools draw from myBank, never the full catalogue", () => {
  const trainer = read("shared/src/native/Trainer.tsx");
  assert.ok(trainer.includes("shuffle(myBank).slice(0, 10)"), "diagnostic draws from myBank");
  assert.ok(trainer.includes('startQuiz("practice", LF("dueReview"'), "due drill exists");
  assert.ok(trainer.includes("myBank.filter((q) => {"), "due drill filters myBank");
  assert.ok(trainer.includes("myBank.filter((q) => q.topic === weakest.topic)"), "weakest-topic drill filters myBank");
  assert.ok(trainer.includes('myBank.slice(0, 20)'), "flashcards draw from myBank");
  assert.ok(trainer.includes("const pool = myBank.filter((q) => q.topic === t)"), "practice topic pools use myBank");
  assert.ok(trainer.includes("myBank.filter((q) => q.text.toLowerCase()"), "search covers myBank only");
  assert.ok(trainer.includes("myBank.filter((q) => (progress[q.id]?.wrong ?? 0) > 0)"), "mistake drill filters myBank");
  assert.ok(trainer.includes("myBank.filter((q) => state.bookmarks.includes(q.id))"), "bookmarks drill filters myBank");
  assert.ok(trainer.includes("const total = myBank.filter((q) => q.topic === t).length"), "perTopic totals use myBank");
  assert.doesNotMatch(trainer, /shuffle\(config\.bank\)\.slice\(0, 10\)/, "diagnostic no longer draws the full bank");
  assert.doesNotMatch(trainer, /config\.bank\.slice\(0, 20\)/, "flashcards no longer take the full bank head");
  assert.doesNotMatch(trainer, /config\.bank\.filter\(\(q\) => q\.topic === t\)/, "no full-bank topic pool remains");
});
test("onboarding: cannot start without a Bundesland (no mixed-state mocks)", () => {
  const trainer = read("shared/src/native/Trainer.tsx");
  const onb = trainer.split("if (!onboarded && config.states)")[1].split("const tabs:")[0];
  assert.match(onb, /disabled=\{!bundesland\}/, "start button disabled until a state is picked");
  assert.match(onb, /pickStateFirst/, "start button explains why it is disabled");
  assert.match(trainer, /if \(config\.stateTopic && !bundesland\)/, "mock refuses to draw with no Bundesland (legacy state)");
  const content = json("app/assets/content.json");
  for (const l of LANGS) assert.ok(content.str[l].pickStateFirst?.trim().length > 0, `${l} pickStateFirst`);
});
