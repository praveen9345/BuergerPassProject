// KV helpers for Mollie website payments (BuergerPass).
// Works over an injected KV-like interface (the Cloudflare KVNamespace
// shape) so Node tests can pass an in-memory stub — no KV import here.
//
// Keys (per-product prefix so a shared namespace never collides):
//   paid:bp:{email}  -> PaidRecord {paymentId, paidAt, amount, currency, devices}
//   pay:{paymentId}  -> {email, product} (payment -> buyer lookup)
//   rl:{ip}          -> {count, windowStart} rate-limit counter
import { CONFIG } from "./config";

export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Device {
  id: string;
  addedAt: string;
}

export interface PaidRecord {
  paymentId: string;
  paidAt: string;
  amount: string;
  currency: string;
  devices: Device[];
}

export interface PaymentLookup {
  email: string;
  product: string;
}

export const MAX_DEVICES = 5;
export const RATE_LIMIT_MAX = 10; // payment creates per IP per hour
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

export function paidKey(email: string): string {
  return `paid:bp:${email.trim().toLowerCase()}`;
}

export function paymentKey(paymentId: string): string {
  return `pay:${paymentId}`;
}

function rateLimitKey(ip: string): string {
  return `rl:${ip}`;
}

async function readJson<T>(kv: KVLike, key: string): Promise<T | null> {
  const raw = await kv.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function getPaidRecord(kv: KVLike, email: string): Promise<PaidRecord | null> {
  return readJson<PaidRecord>(kv, paidKey(email));
}

export async function getPaymentLookup(kv: KVLike, paymentId: string): Promise<PaymentLookup | null> {
  return readJson<PaymentLookup>(kv, paymentKey(paymentId));
}

// Create/update the paid record for an email + remember the payment id.
// Keeps any already-registered devices.
export async function markPaid(
  kv: KVLike,
  email: string,
  record: Omit<PaidRecord, "devices">,
): Promise<PaidRecord> {
  const existing = await getPaidRecord(kv, email);
  const next: PaidRecord = { ...record, devices: existing?.devices ?? [] };
  await kv.put(paidKey(email), JSON.stringify(next));
  await kv.put(paymentKey(record.paymentId), JSON.stringify({ email: email.trim().toLowerCase(), product: CONFIG.product }));
  return next;
}

// Remove the paid record for an email (e.g. after a full refund) and the
// payment lookup for its payment id. Returns true when a record existed.
export async function revokePaid(kv: KVLike, email: string): Promise<boolean> {
  const rec = await getPaidRecord(kv, email);
  if (!rec) return false;
  await kv.delete(paidKey(email));
  await kv.delete(paymentKey(rec.paymentId));
  return true;
}

export type RegisterResult =
  | { ok: true; record: PaidRecord }
  | { ok: false; error: "device_limit"; devices: Device[] };

// Register a device on a paid record. Idempotent (same id re-registers
// for free); a 6th distinct device is rejected with `device_limit`.
export async function registerDevice(
  kv: KVLike,
  email: string,
  deviceId: string,
): Promise<RegisterResult> {
  const rec = await getPaidRecord(kv, email);
  if (!rec) return { ok: false, error: "device_limit", devices: [] };
  if (rec.devices.some((d) => d.id === deviceId)) return { ok: true, record: rec };
  if (rec.devices.length >= MAX_DEVICES) {
    return { ok: false, error: "device_limit", devices: rec.devices };
  }
  const next: PaidRecord = {
    ...rec,
    devices: [...rec.devices, { id: deviceId, addedAt: new Date().toISOString() }],
  };
  await kv.put(paidKey(email), JSON.stringify(next));
  return { ok: true, record: next };
}

// Remove one device; returns the remaining device count.
export async function removeDevice(
  kv: KVLike,
  email: string,
  deviceId: string,
): Promise<{ removed: boolean; count: number }> {
  const rec = await getPaidRecord(kv, email);
  if (!rec) return { removed: false, count: 0 };
  const before = rec.devices.length;
  const next: PaidRecord = { ...rec, devices: rec.devices.filter((d) => d.id !== deviceId) };
  await kv.put(paidKey(email), JSON.stringify(next));
  return { removed: next.devices.length < before, count: next.devices.length };
}

// Rate limit: at most RATE_LIMIT_MAX creates per IP per rolling hour.
// Returns true when the caller is allowed (and counts this call).
export async function checkRateLimit(kv: KVLike, ip: string, now: number = Date.now()): Promise<boolean> {
  const key = rateLimitKey(ip);
  const cur = await readJson<{ count: number; windowStart: number }>(kv, key);
  if (!cur || now - cur.windowStart >= RATE_LIMIT_WINDOW_MS) {
    await kv.put(key, JSON.stringify({ count: 1, windowStart: now }), {
      expirationTtl: 3600,
    });
    return true;
  }
  if (cur.count >= RATE_LIMIT_MAX) return false;
  await kv.put(key, JSON.stringify({ count: cur.count + 1, windowStart: cur.windowStart }), {
    expirationTtl: 3600,
  });
  return true;
}
