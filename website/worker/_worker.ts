// Cloudflare Pages Advanced Mode worker (_worker.js entry) for
// BuergerPass Mollie website payments. Same-origin JSON API only:
//   POST /api/pay/create         {email} -> {checkoutUrl}
//   POST /api/pay/webhook        form id=tr_... (Mollie classic webhook)
//   GET  /api/pay/verify?payment=tr_...[&device=...] -> {paid, email?}
//   GET  /api/pay/status?email=...[&device=...]     -> {paid, deviceCount}
//   POST /api/pay/device/remove {email, deviceId}   -> {ok, count}
// IMPORTANT (learned live Dec 31, 2026): in Advanced Mode this worker
// handles EVERY request — Pages does NOT serve static assets before it.
// So every non-/api path must fall through to env.ASSETS.fetch(request)
// (the platform-provided static-asset binding); without that fallback
// the whole site 404s. /api/* paths never fall through to assets.
// No CORS headers: the browser only ever calls its own origin.
// The Mollie API key is read ONLY from env.MOLLIE_API_KEY (Pages secret);
// it is never logged, never returned, and never appears in any message.
import { CONFIG, localeFor } from "./config";
import { currentAmount, isValidEmail, normalizeEmail } from "./validate";
import { MollieHttpError, createPayment, getPayment, updatePayment, type MolliePayment } from "./mollie";
import {
  checkRateLimit,
  getPaidRecord,
  markPaid,
  registerDevice,
  removeDevice,
  revokePaid,
  type KVLike,
} from "./store";

export interface Env {
  MOLLIE_API_KEY?: string;
  PAID: KVLike;
  // Platform-provided static-asset binding (Pages Advanced Mode).
  // Optional in the type so unit tests can pass an env without it.
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

// Same-origin only: reject POSTs whose Origin header names another origin.
// Requests with no Origin (server-to-server, curl, Mollie webhook) pass.
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

// A Mollie payment counts as fully refunded when amountRefunded covers the
// full amount. Mollie keeps status "paid" after a refund, so the refunded
// amount — not the status — is the signal. A partial refund keeps access:
// the buyer still paid for the product.
function isFullyRefunded(payment: MolliePayment): boolean {
  const amount = parseFloat(payment.amount?.value ?? "0");
  const refunded = parseFloat(payment.amountRefunded?.value ?? "0");
  return amount > 0 && refunded >= amount;
}

async function handleCreate(request: Request, env: Env): Promise<Response> {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_email" }, 400);
  }
  const email = normalizeEmail((body as { email?: unknown } | null)?.email);
  if (!isValidEmail(email)) return json({ error: "invalid_email" }, 400);
  if (!(await checkRateLimit(env.PAID, clientIp(request)))) {
    return json({ error: "rate_limited" }, 429);
  }
  const key = env.MOLLIE_API_KEY;
  if (!key) return json({ error: "payment_unavailable" }, 503);
  const origin = new URL(request.url).origin;
  const amount = currentAmount();
  try {
    // The payment id is assigned by Mollie at creation, so the redirect
    // URL containing `?paid=1&payment={id}` cannot be set in the create
    // call: create with the plain return URL, then PATCH the final one.
    // A failed PATCH is non-fatal — the browser also stores the payment
    // id (returned below) and verifies from that on return.
    const { id, checkoutUrl } = await createPayment(key, {
      amount,
      currency: CONFIG.currency,
      description: CONFIG.description,
      redirectUrl: `${origin}/?paid=1`,
      webhookUrl: `${origin}/api/pay/webhook`,
      metadata: { email, product: CONFIG.product },
      locale: localeFor(request.headers.get("Accept-Language")),
    });
    try {
      await updatePayment(key, id, { redirectUrl: `${origin}/?paid=1&payment=${id}` });
    } catch {
      // Keep the checkout working; verify falls back to the stored id.
    }
    return json({ checkoutUrl, paymentId: id });
  } catch {
    // Mollie unreachable / rejected: 502, no key or Mollie detail leaks.
    return json({ error: "payment_failed" }, 502);
  }
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  // Mollie posts application/x-www-form-urlencoded with a single id=tr_...
  const text = await request.text();
  const id = new URLSearchParams(text).get("id");
  if (!id) return json({ ok: true });
  const key = env.MOLLIE_API_KEY;
  if (!key) return json({ error: "payment_unavailable" }, 503);
  let payment;
  try {
    payment = await getPayment(key, id);
  } catch (e) {
    // Unknown/deleted payment id -> 200 so Mollie stops retrying.
    if (e instanceof MollieHttpError && e.status === 404) return json({ ok: true });
    // Mollie fetch itself failed -> 503 so Mollie retries.
    return json({ error: "payment_failed" }, 503);
  }
  // Fetch-to-confirm: never trust the posted body for status.
  if (payment.status === "paid") {
    const email = normalizeEmail(payment.metadata?.email);
    if (email && isValidEmail(email)) {
      // A full refund revokes access (Mollie sends no webhook for refunds
      // and keeps status "paid", so the refunded amount is the signal).
      if (isFullyRefunded(payment)) {
        await revokePaid(env.PAID, email);
      } else {
        const amount = payment.amount?.value ?? currentAmount();
        const currency = payment.amount?.currency ?? CONFIG.currency;
        await markPaid(env.PAID, email, {
          paymentId: payment.id,
          paidAt: payment.paidAt ?? new Date().toISOString(),
          amount,
          currency,
        });
      }
    }
  }
  return json({ ok: true });
}

async function handleVerify(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const paymentId = url.searchParams.get("payment") ?? "";
  const device = url.searchParams.get("device") ?? request.headers.get("x-device-id") ?? "";
  if (!paymentId) return json({ paid: false });
  const key = env.MOLLIE_API_KEY;
  if (!key) return json({ error: "payment_unavailable" }, 503);
  let payment;
  try {
    payment = await getPayment(key, paymentId);
  } catch (e) {
    if (e instanceof MollieHttpError && e.status === 404) return json({ paid: false });
    return json({ error: "payment_failed" }, 502);
  }
  const email = normalizeEmail(payment.metadata?.email);
  if (payment.status !== "paid" || !email || !isValidEmail(email)) {
    return json({ paid: false });
  }
  // A fully refunded payment must not unlock (or keep) access.
  if (isFullyRefunded(payment)) {
    await revokePaid(env.PAID, email);
    return json({ paid: false });
  }
  const amount = payment.amount?.value ?? currentAmount();
  const currency = payment.amount?.currency ?? CONFIG.currency;
  await markPaid(env.PAID, email, {
    paymentId: payment.id,
    paidAt: payment.paidAt ?? new Date().toISOString(),
    amount,
    currency,
  });
  let deviceLimit = false;
  if (device) {
    const r = await registerDevice(env.PAID, email, device);
    deviceLimit = !r.ok;
  }
  return json({ paid: true, email, ...(deviceLimit ? { deviceLimit: true } : {}) });
}

async function handleStatus(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const email = normalizeEmail(url.searchParams.get("email"));
  const device = url.searchParams.get("device") ?? request.headers.get("x-device-id") ?? "";
  if (!email || !isValidEmail(email)) return json({ paid: false });
  const rec = await getPaidRecord(env.PAID, email);
  if (!rec) return json({ paid: false });
  // Re-validate with Mollie: a full refund must revoke access, and Mollie
  // sends no webhook for refunds (status stays "paid"), so the KV record
  // alone cannot tell. Fail open on Mollie errors — never lock out a paying
  // user because of a transient fetch failure; only a positively reported
  // full refund revokes.
  const key = env.MOLLIE_API_KEY;
  if (key) {
    try {
      const payment = await getPayment(key, rec.paymentId);
      if (isFullyRefunded(payment)) {
        await revokePaid(env.PAID, email);
        return json({ paid: false });
      }
    } catch {
      // Keep the KV record (fail open).
    }
  }
  let deviceLimit = false;
  let count = rec.devices.length;
  if (device) {
    const r = await registerDevice(env.PAID, email, device);
    deviceLimit = !r.ok;
    count = r.ok ? r.record.devices.length : r.devices.length;
  }
  return json({ paid: true, deviceCount: count, ...(deviceLimit ? { deviceLimit: true } : {}) });
}

async function handleDeviceRemove(request: Request, env: Env): Promise<Response> {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
  const { email: rawEmail, deviceId } = (body ?? {}) as { email?: unknown; deviceId?: unknown };
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || typeof deviceId !== "string" || !deviceId) {
    return json({ error: "invalid_request" }, 400);
  }
  const { removed, count } = await removeDevice(env.PAID, email, deviceId);
  return json({ ok: true, removed, count });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (path === "/api/pay/create" && request.method === "POST") return handleCreate(request, env);
      if (path === "/api/pay/webhook" && request.method === "POST") return handleWebhook(request, env);
      if (path === "/api/pay/verify" && request.method === "GET") return handleVerify(request, env);
      if (path === "/api/pay/status" && request.method === "GET") return handleStatus(request, env);
      if (path === "/api/pay/device/remove" && request.method === "POST") return handleDeviceRemove(request, env);
      // /api/* paths that are not a route above -> 404 JSON, never assets.
      if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);
      // Every other path is a static asset (or the SPA fallback): let
      // Pages serve it. Without this the whole site 404s (Dec 31, 2026).
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return json({ error: "not_found" }, 404);
    } catch {
      return json({ error: "internal" }, 500);
    }
  },
};
