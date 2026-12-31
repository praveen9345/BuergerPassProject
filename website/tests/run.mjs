// BuergerPass Mollie website payments — unit tests. Run: npm test (from website/).
// Node only, no new deps. The worker is bundled with esbuild and tested
// with a mocked global fetch (NEVER a real Mollie call) + an in-memory KV stub.
// Placeholder key values only — no real Mollie keys anywhere (see forbidden scan).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(here, "..");
let pass = 0, fail = 0; const failures = [];
const ok = (cond, name) => { if (cond) pass++; else { fail++; failures.push(name); } };
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// Bundle the real worker + validate/config/store + i18n with esbuild.
const entry = path.join(here, ".entry.ts");
fs.writeFileSync(entry, `
export { default as worker } from "../worker/_worker";
export * from "../worker/validate";
export * from "../worker/config";
export * from "../worker/store";
export { STR } from "../src/i18n";
`);
const out = path.join(here, ".bundle.cjs");
execFileSync(path.join(web, "node_modules/.bin/esbuild"), [entry, "--bundle", "--platform=node", "--format=cjs", `--outfile=${out}`], { stdio: "pipe" });
const D = await import(out);
const { worker, isValidEmail, normalizeEmail, currentAmount, formatAmount, localeFor, STR } = D;

// --- in-memory KV stub (KVNamespace shape) ---
class MemKV {
  constructor() { this.map = new Map(); }
  async get(k) { return this.map.has(k) ? this.map.get(k) : null; }
  async put(k, v) { this.map.set(k, v); }
  async delete(k) { this.map.delete(k); }
}

// --- mocked Mollie (global fetch) ---
const PLACEHOLDER_KEY = "test_00000000000000000000000000000000";
const calls = []; // every fetch call the worker makes
let payments = {}; // id -> payment object (or {__status: n} for an HTTP error)
let mollieThrows = false;
function molliePayment(id, status, email, refunded = "0.00") {
  return { id, status, amount: { value: "4.99", currency: "EUR" }, amountRefunded: { value: refunded, currency: "EUR" }, amountRemaining: { value: (4.99 - parseFloat(refunded)).toFixed(2), currency: "EUR" }, description: "BuergerPass Lifetime", metadata: { email, product: "buergerpass" }, paidAt: "2026-12-31T10:00:00+00:00", _links: { checkout: { href: `https://checkout.example/pay/${id}` } } };
}
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method ?? "GET", body: init.body ? String(init.body) : undefined });
  if (mollieThrows) throw new Error("mock network down");
  const u = String(url);
  if (u.startsWith("https://api.mollie.com/v2/payments/") && (init.method ?? "GET") === "GET") {
    const id = decodeURIComponent(u.split("/v2/payments/")[1]);
    const p = payments[id];
    if (!p) return new Response(JSON.stringify({ status: 404, title: "Not Found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    if (p.__status) return new Response(JSON.stringify({}), { status: p.__status, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify(p), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  if (u === "https://api.mollie.com/v2/payments" && init.method === "POST") {
    const p = molliePayment("tr_test123", "open", JSON.parse(init.body).metadata.email);
    payments["tr_test123"] = p;
    return new Response(JSON.stringify(p), { status: 201, headers: { "Content-Type": "application/json" } });
  }
  if (u.startsWith("https://api.mollie.com/v2/payments/") && init.method === "PATCH") {
    const id = decodeURIComponent(u.split("/v2/payments/")[1]);
    return new Response(JSON.stringify(payments[id] ?? molliePayment(id, "open", "x@example.com")), { status: 200, headers: { "Content-Type": "application/json" } });
  }
  throw new Error(`unexpected fetch: ${u}`);
};

const ORIGIN = "https://buergerpass.pages.dev";
const makeEnv = (kv, key = PLACEHOLDER_KEY) => (key === null ? { PAID: kv } : { MOLLIE_API_KEY: key, PAID: kv });
async function call(env, path, init = {}) {
  const res = await worker.fetch(new Request(`${ORIGIN}${path}`, init), env);
  let body = {};
  try { body = await res.json(); } catch { /* empty */ }
  return { status: res.status, body };
}
function postJson(path, obj, headers = {}) {
  return { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(obj) };
}

// 1. Price math: launch until 2027-03-23 inclusive, regular from 2027-03-24.
eq(currentAmount(new Date("2027-03-23T12:00:00Z")), "4.99", "launch price on 2027-03-23");
eq(currentAmount(new Date("2027-03-24T00:00:00Z")), "6.99", "regular price on 2027-03-24");
eq(currentAmount(new Date("2026-12-31T00:00:00Z")), "4.99", "launch price in 2026");
eq(formatAmount("4.9"), "4.90", "amount formats to 2 decimals");
eq(formatAmount(6.99), "6.99", "amount formats number");

// 2. Email validation.
for (const e of ["a@b.de", "Nisha.Das+test@ik.me", "  USER@EXAMPLE.COM  "]) ok(isValidEmail(e), `valid email ${e}`);
for (const e of ["", "no-at", "a@b", "a@@b.de", "a b@c.de", "@b.de", "a@.de", "a@b..de", "x".repeat(250) + "@b.de"]) ok(!isValidEmail(e), `invalid email ${JSON.stringify(e).slice(0, 40)}`);
eq(normalizeEmail("  Nisha@IK.ME "), "nisha@ik.me", "email normalised lowercase+trim");
eq(localeFor(null), "de_DE", "locale default de_DE");
eq(localeFor("uk-UA,uk;q=0.9,en;q=0.8"), "uk_UA", "locale uk from Accept-Language");
eq(localeFor("ar-SA"), "ar_SA", "locale ar");
eq(localeFor("xx-YY"), "de_DE", "locale unknown falls back to de_DE");

// 3. Create route: returns checkoutUrl, calls Mollie with the right body.
{
  const kv = new MemKV(); const env = makeEnv(kv); calls.length = 0;
  const r = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: "Buyer@Example.com" }, { "cf-connecting-ip": "1.2.3.4" }));
  eq(r.status, 200, "create 200");
  ok(typeof r.body.checkoutUrl === "string" && r.body.checkoutUrl.includes("checkout.example"), "create returns checkoutUrl");
  const createCall = calls.find((c) => c.method === "POST" && c.url === "https://api.mollie.com/v2/payments");
  ok(!!createCall, "create calls Mollie POST /v2/payments");
  const cb = JSON.parse(createCall.body);
  eq(cb.amount, { value: "4.99", currency: "EUR" }, "create amount EUR 4.99");
  eq(cb.metadata, { email: "buyer@example.com", product: "buergerpass" }, "create metadata email+product");
  eq(cb.redirectUrl, `${ORIGIN}/?paid=1`, "create redirectUrl is the plain return URL");
  eq(cb.webhookUrl, `${ORIGIN}/api/pay/webhook`, "create webhookUrl");
  eq(cb.locale, "de_DE", "create locale de_DE default");
  ok(createCall.url.startsWith("https://api.mollie.com/v2/payments"), "create hits Mollie base");
  const patchCall = calls.find((c) => c.method === "PATCH");
  ok(!!patchCall, "create PATCHes the final redirectUrl with the payment id");
  eq(JSON.parse(patchCall.body).redirectUrl, `${ORIGIN}/?paid=1&payment=tr_test123`, "PATCH redirectUrl has payment id");
  ok(!JSON.stringify(calls).includes(PLACEHOLDER_KEY), "Mollie key never appears in request bodies");
  // bad email -> 400, no Mollie call
  calls.length = 0;
  const bad = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: "not-an-email" }, { "cf-connecting-ip": "1.2.3.5" }));
  eq(bad.status, 400, "create bad email 400");
  eq(bad.body.error, "invalid_email", "create bad email error code");
  ok(calls.length === 0, "bad email makes no Mollie call");
  // non-same-origin POST -> 403
  const evil = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: "a@b.de" }, { Origin: "https://evil.example", "cf-connecting-ip": "1.2.3.6" }));
  eq(evil.status, 403, "cross-origin create 403");
  // uk locale from Accept-Language
  calls.length = 0;
  await call(env, "/api/pay/create", { ...postJson("/api/pay/create", { email: "u@b.de" }, { "cf-connecting-ip": "1.2.3.7" }), headers: { "Content-Type": "application/json", "cf-connecting-ip": "1.2.3.7", "Accept-Language": "uk-UA" } });
  const ukCall = calls.find((c) => c.method === "POST");
  eq(JSON.parse(ukCall.body).locale, "uk_UA", "create locale uk_UA from header");
}

// 4. Webhook fetch-to-confirm.
{
  const kv = new MemKV(); const env = makeEnv(kv);
  payments = { tr_paid1: molliePayment("tr_paid1", "paid", "paid@example.com") };
  const r = await call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "id=tr_paid1" });
  eq(r.status, 200, "webhook paid 200");
  const rec = JSON.parse(await kv.get("paid:bp:paid@example.com"));
  eq(rec?.paymentId, "tr_paid1", "webhook paid writes KV paid record");
  eq(rec?.amount, "4.99", "webhook paid record amount");
  eq(JSON.parse(await kv.get("pay:tr_paid1"))?.email, "paid@example.com", "webhook writes payment lookup");
  // failed payment -> nothing written
  payments = { tr_failed1: molliePayment("tr_failed1", "failed", "fail@example.com") };
  await call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "id=tr_failed1" });
  eq(await kv.get("paid:bp:fail@example.com"), null, "webhook failed writes nothing");
  // fake id -> Mollie 404 -> 200, no write
  payments = {};
  const fake = await call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "id=tr_fake" });
  eq(fake.status, 200, "webhook fake id 200 (Mollie stops retrying)");
  eq(await kv.get("paid:bp:fake@example.com"), null, "webhook fake id writes nothing");
  // Mollie fetch throws -> 503 (Mollie retries)
  mollieThrows = true;
  const down = await call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "id=tr_paid1" });
  eq(down.status, 503, "webhook Mollie down 503");
  mollieThrows = false;
}

// 5. Verify route.
{
  const kv = new MemKV(); const env = makeEnv(kv);
  payments = { tr_paid2: molliePayment("tr_paid2", "paid", "verify@example.com") };
  const r = await call(env, "/api/pay/verify?payment=tr_paid2&device=dev-1");
  eq(r.status, 200, "verify 200");
  eq(r.body, { paid: true, email: "verify@example.com" }, "verify paid:true + email");
  const rec = JSON.parse(await kv.get("paid:bp:verify@example.com"));
  eq(rec.devices.map((d) => d.id), ["dev-1"], "verify registers caller device");
  payments = { tr_open1: molliePayment("tr_open1", "open", "open@example.com") };
  const r2 = await call(env, "/api/pay/verify?payment=tr_open1");
  eq(r2.body, { paid: false }, "verify open payment paid:false");
  eq(await kv.get("paid:bp:open@example.com"), null, "verify open writes nothing");
  const r3 = await call(env, "/api/pay/verify?payment=tr_missing");
  eq(r3.body, { paid: false }, "verify unknown payment paid:false");
}

// 6. Status route + 5-device limit + remove frees a slot.
{
  const kv = new MemKV(); const env = makeEnv(kv);
  payments = { tr_paid3: molliePayment("tr_paid3", "paid", "multi@example.com") };
  await call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "id=tr_paid3" });
  for (let i = 1; i <= 5; i++) {
    const r = await call(env, `/api/pay/status?email=multi@example.com&device=d${i}`);
    eq(r.body.paid, true, `status device d${i} paid`);
    eq(r.body.deviceCount, i, `status device count ${i}`);
  }
  const sixth = await call(env, "/api/pay/status?email=multi@example.com&device=d6");
  eq(sixth.body.paid, true, "6th device still paid:true");
  eq(sixth.body.deviceLimit, true, "6th device rejected with deviceLimit");
  eq(sixth.body.deviceCount, 5, "6th device count stays 5");
  const rm = await call(env, "/api/pay/device/remove", postJson("/api/pay/device/remove", { email: "multi@example.com", deviceId: "d1" }));
  eq(rm.body, { ok: true, removed: true, count: 4 }, "remove device frees a slot");
  const after = await call(env, "/api/pay/status?email=multi@example.com&device=d6");
  eq(after.body.deviceLimit, undefined, "new device joins after removal");
  eq(after.body.deviceCount, 5, "device count back to 5");
  const unpaid = await call(env, "/api/pay/status?email=nobody@example.com");
  eq(unpaid.body, { paid: false }, "status unpaid email paid:false");
}

// 7. Rate limit: 11th create in an hour -> 429.
{
  const kv = new MemKV(); const env = makeEnv(kv); calls.length = 0;
  let last = null;
  for (let i = 0; i < 11; i++) {
    last = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: `rl${i}@example.com` }, { "cf-connecting-ip": "9.9.9.9" }));
  }
  eq(last.status, 429, "11th create in an hour 429");
  eq(last.body.error, "rate_limited", "rate limit error code");
  const otherIp = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: "other@example.com" }, { "cf-connecting-ip": "8.8.8.8" }));
  eq(otherIp.status, 200, "different IP not rate limited");
}

// 8. Missing MOLLIE_API_KEY -> 503 payment_unavailable.
{
  const kv = new MemKV(); const env = makeEnv(kv, null);
  const r = await call(env, "/api/pay/create", postJson("/api/pay/create", { email: "a@b.de" }, { "cf-connecting-ip": "7.7.7.7" }));
  eq(r.status, 503, "missing key create 503");
  eq(r.body.error, "payment_unavailable", "missing key error code");
  ok(!JSON.stringify(r.body).includes("MOLLIE"), "missing key message leaks no key name detail");
  const v = await call(env, "/api/pay/verify?payment=tr_x");
  eq(v.status, 503, "missing key verify 503");
}

// 9. Unknown paths -> 404 JSON (never a pass-through fetch).
// Non-/api paths fall through to env.ASSETS (static assets): in Pages
// Advanced Mode the worker handles EVERY request, so without this the
// whole site 404s (live incident Dec 31, 2026 — restored same day).
{
  const kv = new MemKV(); const env = makeEnv(kv);
  const r = await call(env, "/api/nope");
  eq(r.status, 404, "unknown path 404");
  eq(r.body.error, "not_found", "unknown path error code");
  // Non-API path with no ASSETS binding -> 404 JSON (old behaviour).
  const noAssets = await call(env, "/assets/app.js");
  eq(noAssets.status, 404, "static path without ASSETS 404");
  // Non-API path WITH an ASSETS binding -> delegated to Pages assets.
  const seen = [];
  const envAssets = { ...makeEnv(kv), ASSETS: { fetch: async (req) => { seen.push(req.url); return new Response("static-bytes", { status: 200, headers: { "Content-Type": "application/javascript" } }); } } };
  const raw = await worker.fetch(new Request(`${ORIGIN}/assets/app.js`), envAssets);
  eq(raw.status, 200, "static path with ASSETS 200");
  eq(await raw.text(), "static-bytes", "static path served from ASSETS");
  eq(seen, [`${ORIGIN}/assets/app.js`], "ASSETS.fetch called with the original request URL");
  const home = await worker.fetch(new Request(`${ORIGIN}/`), envAssets);
  eq(home.status, 200, "homepage falls through to ASSETS");
  // /api/* unknown paths NEVER fall through to assets, even with ASSETS.
  const apiNope = await worker.fetch(new Request(`${ORIGIN}/api/nope`), envAssets);
  eq(apiNope.status, 404, "unknown /api path still 404 with ASSETS");
  eq(seen.length, 2, "unknown /api path did not call ASSETS.fetch");
}

// 10. i18n parity of all NEW keys across the 6 languages (no empty strings).
{
  const NEW_KEYS = ["payEmailLabel", "payEmailPlaceholder", "payWithMollie", "payError", "payFailed", "payCanceled", "paySuccess", "restoreTitle", "restoreButton", "restoreNotFound", "deviceLimit", "removeDevice", "payingRedirect", "devices", "launchPriceNote", "lifetimeActivePaid"];
  const langs = ["de", "en", "uk", "ar", "tr", "ru"];
  for (const l of langs) {
    for (const k of NEW_KEYS) {
      ok(typeof STR[l][k] === "string" && STR[l][k].trim().length > 0, `i18n ${l}.${k} present + non-empty`);
    }
    const missing = NEW_KEYS.filter((k) => !(k in STR[l]));
    eq(missing, [], `i18n ${l} has all new keys`);
  }
  // Full-dict parity (existing keys too).
  const base = new Set(Object.keys(STR.de));
  for (const l of langs.slice(1)) {
    eq([...Object.keys(STR[l])].sort(), [...base].sort(), `i18n full key parity de vs ${l}`);
  }
  ok(STR.de.payWithMollie.includes("{price}"), "payWithMollie has {price} placeholder");
}

// 10b. Lifetime card label: launch price €4.99 now, regular €6.99 from 23 Mar 2027.
{
  const langs = ["de", "en", "uk", "ar", "tr", "ru"];
  for (const l of langs) {
    const label = STR[l].lifetime;
    const launch = label.includes("4,99") ? label.indexOf("4,99") : label.indexOf("4.99");
    const regular = label.includes("6,99") ? label.indexOf("6,99") : label.indexOf("6.99");
    ok(launch >= 0, `i18n ${l}.lifetime shows launch price 4.99`);
    ok(regular > launch, `i18n ${l}.lifetime shows regular price 6.99 after launch price`);
    ok(label.includes("23.03.2027") || label.includes("23 Mar 2027"), `i18n ${l}.lifetime names the regular-price date`);
    const note = STR[l].launchPriceNote;
    ok(typeof note === "string" && (note.includes("4,99") || note.includes("4.99")), `i18n ${l}.launchPriceNote shows launch price`);
  }
}

// 11. Forbidden-strings scan of website/src + website/worker.
// No QrSortable Mollie values, no profile ids, no real keys — ever.
// NOTE: the word "QrSortable" legitimately appears once in pre-existing
// App.tsx (line ~508, the footer provider line authorised Dec 30, 2026
// for the Impressum — it is a business/provider name, not a Mollie org,
// profile or key, and this task must not change other UI/strings). So
// the QrSortable check only fires when it appears in a Mollie/payment
// context (same line as mollie/pay/profile/org/api/key); the hard bans
// below (pfl_, org id, real key patterns) apply anywhere.
{
  const FORBIDDEN = [
    [/pfl_[A-Za-z0-9]+/, "pfl_ profile id"],
    [/test_dHar/, "test_dHar (real test key prefix)"],
    [/live_[A-Za-z0-9]{20,}/, "live_ API key"],
    [/test_[A-Za-z0-9]{20,}(?<!test_00000000000000000000000000000000)/, "real-looking test_ key"],
    [/org_19505298/, "org_19505298"],
    [/MOLLIE_API_KEY\s*=\s*["'][^"']+["']/, "hard-coded MOLLIE_API_KEY value"],
  ];
  const scanDirs = [path.join(web, "src"), path.join(web, "worker")];
  const hits = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js|mjs)$/.test(f.name)) {
        const text = fs.readFileSync(p, "utf8");
        for (const [re, label] of FORBIDDEN) if (re.test(text)) hits.push(`${path.relative(web, p)}: ${label}`);
        // QrSortable in a Mollie/payment context only (see note above).
        for (const line of text.split("\n")) {
          if (/qrsortable/i.test(line) && /(mollie|pay|profile|org|api|key)/i.test(line)) {
            hits.push(`${path.relative(web, p)}: qrsortable in Mollie context: ${line.trim().slice(0, 80)}`);
          }
        }
      }
    }
  };
  for (const d of scanDirs) walk(d);
  eq(hits, [], `forbidden-strings scan clean (hits: ${hits.join("; ") || "none"})`);
}

// 12. Worker bundle builds and dist/_worker.js exists after build.
{
  execFileSync("node", [path.join(web, "scripts/build-worker.mjs")], { stdio: "pipe" });
  const bundle = path.join(web, "dist/_worker.js");
  ok(fs.existsSync(bundle), "dist/_worker.js exists after build-worker");
  const text = fs.readFileSync(bundle, "utf8");
  ok(text.includes("/api/pay/create"), "worker bundle contains create route");
  ok(text.includes("/api/pay/webhook"), "worker bundle contains webhook route");
  ok(!text.includes("MOLLIE_API_KEY="), "worker bundle has no hard-coded key");
}

// 13. Language switch applies immediately (regression: Dec 31, 2026 —
// Settings language buttons only changed local draft state; the UI text
// only changed after pressing Save, and the choice was lost on navigation
// because Settings remounts with the unchanged app language).
{
  const appSrc = fs.readFileSync(path.join(web, "src/App.tsx"), "utf8");
  const settingsStart = appSrc.indexOf("function Settings(");
  const settingsEnd = appSrc.indexOf("function Onboarding(", settingsStart);
  const settingsSrc = appSrc.slice(settingsStart, settingsEnd);
  ok(settingsStart > 0 && settingsEnd > settingsStart, "Settings component found in App.tsx");
  const langBtn = settingsSrc.match(/LANGS\.map\(\(x\) => \([\s\S]*?<button[^>]*onClick=\{([^}]*)\}/);
  ok(!!langBtn, "Settings language button found");
  const handler = langBtn?.[1] ?? "";
  ok(/onSave\(/.test(handler) || /onLang\(/.test(handler), "Settings language button applies immediately (calls onSave/onLang), not just setL");
  ok(!/^\s*\(\) => setL\(x\.code\)\s*$/.test(handler), "Settings language button does not only set local draft state");
  // App must pass a Settings onSave that updates the live language AND persists it.
  const appOnSave = appSrc.match(/<Settings[\s\S]*?onSave=\{([^}]*)\}/);
  ok(!!appOnSave, "App passes onSave to Settings");
  ok(/setLangOverride/.test(appOnSave?.[1] ?? ""), "App Settings onSave sets the live language override");
  ok(/saveSettings\.mutate/.test(appOnSave?.[1] ?? ""), "App Settings onSave persists settings");
  // Persistence half: saved language survives a getState round-trip.
  const apiEntry = path.join(here, ".api-entry.ts");
  const apiOut = path.join(here, ".api-bundle.cjs");
  fs.writeFileSync(apiEntry, `export { api } from "../src/api";\n`);
  execFileSync(path.join(web, "node_modules/.bin/esbuild"), [apiEntry, "--bundle", "--platform=node", "--format=cjs", `--outfile=${apiOut}`], { stdio: "pipe" });
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
  const { api } = await import(apiOut);
  await api.saveSettings({ bundesland: "Berlin", language: "ar", examDate: null, onboarded: true });
  const st = await api.getState({});
  eq(st.language, "ar", "saved language ar survives getState (localStorage round-trip)");
  store.set("german-static-v1:state", JSON.stringify({ language: "xx" }));
  const st2 = await api.getState({});
  eq(st2.language, "de", "invalid stored language falls back to de");
  fs.rmSync(apiEntry, { force: true }); fs.rmSync(apiOut, { force: true });
}

// 14. Paid users never see the "(preview)" label (regression: Dec 31, 2026 —
// the Mollie-paid flow set the same `unlocked` flag as the free preview,
// so paying users saw "Lifetime active (preview)").
{
  const langs = ["de", "en", "uk", "ar", "tr", "ru"];
  const previewWords = { de: "Vorschau", en: "preview", uk: "попередній перегляд", ar: "معاينة", tr: "önizleme", ru: "предпросмотр" };
  for (const l of langs) {
    ok(STR[l].lifetimeActivePaid !== STR[l].lifetimeActive, `i18n ${l}.lifetimeActivePaid differs from the preview label`);
    ok(!STR[l].lifetimeActivePaid.includes(previewWords[l]), `i18n ${l}.lifetimeActivePaid has no preview word`);
    ok(STR[l].lifetimeActivePaid.includes("✓"), `i18n ${l}.lifetimeActivePaid keeps the check mark`);
  }
  const appSrc = fs.readFileSync(path.join(web, "src/App.tsx"), "utf8");
  ok(appSrc.includes("lifetimeActivePaid"), "App uses lifetimeActivePaid somewhere");
  ok(/paidEmail \? t\.lifetimeActivePaid : t\.lifetimeActive/.test(appSrc), "pro card / Settings show the paid label when paidEmail is set");
  ok(/paid \? t\.lifetimeActivePaid : t\.lifetimeActive/.test(appSrc), "Paywall shows the paid label when paid");
  ok(/paid=\{!!data\.paidEmail\}/.test(appSrc), "App passes paid into Paywall");
}

// 15. Refund auto-revoke (regression: Dec 31, 2026 — the worker had no
// refund handling; a refunded email still showed paid on the site. Mollie
// keeps status "paid" after a refund, so amountRefunded is the signal).
{
  const kv = new MemKV(); const env = makeEnv(kv);
  const webhook = (id) => call(env, "/api/pay/webhook", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `id=${id}` });
  // Paid record first, then the same payment fully refunded via webhook.
  payments = { tr_ref1: molliePayment("tr_ref1", "paid", "refund@example.com") };
  await webhook("tr_ref1");
  eq(JSON.parse(await kv.get("paid:bp:refund@example.com"))?.paymentId, "tr_ref1", "refund setup: paid record exists");
  payments = { tr_ref1: molliePayment("tr_ref1", "paid", "refund@example.com", "4.99") };
  const r = await webhook("tr_ref1");
  eq(r.status, 200, "webhook refunded 200");
  eq(await kv.get("paid:bp:refund@example.com"), null, "webhook fully refunded removes the paid record");
  eq(await kv.get("pay:tr_ref1"), null, "webhook fully refunded removes the payment lookup");
  const st = await call(env, "/api/pay/status?email=refund@example.com");
  eq(st.body, { paid: false }, "status after refund paid:false");
  // Partial refund keeps access.
  payments = { tr_ref2: molliePayment("tr_ref2", "paid", "partial@example.com") };
  await webhook("tr_ref2");
  payments = { tr_ref2: molliePayment("tr_ref2", "paid", "partial@example.com", "1.00") };
  await webhook("tr_ref2");
  const st2 = await call(env, "/api/pay/status?email=partial@example.com");
  eq(st2.body.paid, true, "partial refund keeps access");
  // Verify with a refunded payment -> paid:false + record removed.
  payments = { tr_ref3: molliePayment("tr_ref3", "paid", "vref@example.com") };
  await webhook("tr_ref3");
  payments = { tr_ref3: molliePayment("tr_ref3", "paid", "vref@example.com", "4.99") };
  const v = await call(env, "/api/pay/verify?payment=tr_ref3");
  eq(v.body, { paid: false }, "verify refunded payment paid:false");
  eq(await kv.get("paid:bp:vref@example.com"), null, "verify refunded removes the paid record");
  // Status re-validation: paid record + Mollie says refunded -> revoked.
  payments = { tr_ref4: molliePayment("tr_ref4", "paid", "sref@example.com") };
  await webhook("tr_ref4");
  payments = { tr_ref4: molliePayment("tr_ref4", "paid", "sref@example.com", "4.99") };
  const s = await call(env, "/api/pay/status?email=sref@example.com");
  eq(s.body, { paid: false }, "status re-validation revokes a refunded payment");
  eq(await kv.get("paid:bp:sref@example.com"), null, "status re-validation removes the record");
  // Status fail-open: Mollie down -> paid record kept, still paid.
  payments = { tr_ref5: molliePayment("tr_ref5", "paid", "down@example.com") };
  await webhook("tr_ref5");
  mollieThrows = true;
  const d = await call(env, "/api/pay/status?email=down@example.com");
  eq(d.body.paid, true, "status fails open when Mollie is down");
  mollieThrows = false;
  const d2 = await call(env, "/api/pay/status?email=down@example.com");
  eq(d2.body.paid, true, "status still paid after Mollie recovers");
}

fs.rmSync(entry, { force: true }); fs.rmSync(out, { force: true });
console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log("FAILURES:\n- " + failures.join("\n- ")); process.exit(1); }
