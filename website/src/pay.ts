// Browser client for Mollie website payments (BuergerPass).
// Same-origin calls only — the worker lives on this site under /api/pay/*,
// so no CORS is involved. The server (worker) is authoritative for the
// price and the paid state; the browser never decides either.
// The free preview unlock in api.setUnlocked stays untouched; this is
// the paid flow alongside it.
const DEVICE_KEY = "bp-device";
const PAID_EMAIL_KEY = "bp-paid-email";
const PENDING_PAYMENT_KEY = "bp-pending-payment";

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Stable per-device id, used for the 5-device limit. Kept in localStorage.
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = `bp-device:${uuid()}`;
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return `bp-device:${uuid()}`;
  }
}

export function getPaidEmail(): string | null {
  try {
    return localStorage.getItem(PAID_EMAIL_KEY);
  } catch {
    return null;
  }
}

export function setPaidEmail(email: string | null): void {
  try {
    if (email) localStorage.setItem(PAID_EMAIL_KEY, email);
    else localStorage.removeItem(PAID_EMAIL_KEY);
  } catch {
    // storage blocked: in-memory only, unlock still works this session
  }
}

function getPendingPayment(): string | null {
  try {
    return sessionStorage.getItem(PENDING_PAYMENT_KEY);
  } catch {
    return null;
  }
}

function setPendingPayment(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(PENDING_PAYMENT_KEY, id);
    else sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    // ignore
  }
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// Display price for the pay button (server price is authoritative;
// this only labels the button — launch €4.99 until 23 Mar 2027, then €6.99).
export function displayPrice(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10) <= "2027-03-23" ? "€4.99" : "€6.99";
}

// Start a payment: returns the Mollie checkout URL. The payment id is
// kept in sessionStorage as a fallback if the return URL ever loses it.
export async function createCheckout(email: string): Promise<{ checkoutUrl: string; paymentId?: string }> {
  const res = await fetch("/api/pay/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
  const data = await readJson(res);
  if (!res.ok || typeof data.checkoutUrl !== "string") {
    throw new Error(typeof data.error === "string" ? data.error : "payment_failed");
  }
  if (typeof data.paymentId === "string") setPendingPayment(data.paymentId);
  setPaidEmail(email.trim().toLowerCase());
  return { checkoutUrl: data.checkoutUrl, paymentId: data.paymentId as string | undefined };
}

// Called on return from Mollie (?paid=1&payment=tr_...). Verifies with the
// server, which re-checks the payment with Mollie — never trusts the URL.
export async function verifyReturn(
  paymentId: string | null,
  deviceId: string,
): Promise<{ paid: boolean; email?: string; deviceLimit?: boolean }> {
  const id = paymentId ?? getPendingPayment();
  setPendingPayment(null);
  if (!id) return { paid: false };
  const url = `/api/pay/verify?payment=${encodeURIComponent(id)}&device=${encodeURIComponent(deviceId)}`;
  const res = await fetch(url);
  const data = await readJson(res);
  if (!res.ok) return { paid: false };
  return {
    paid: data.paid === true,
    email: typeof data.email === "string" ? data.email : undefined,
    deviceLimit: data.deviceLimit === true,
  };
}

// Restore on another device: is this email paid? Registers this device
// (max 5) when paid.
export async function checkPaid(
  email: string,
  deviceId: string,
): Promise<{ paid: boolean; deviceCount?: number; deviceLimit?: boolean }> {
  const url = `/api/pay/status?email=${encodeURIComponent(email.trim().toLowerCase())}&device=${encodeURIComponent(deviceId)}`;
  const res = await fetch(url);
  const data = await readJson(res);
  if (!res.ok) return { paid: false };
  return {
    paid: data.paid === true,
    deviceCount: typeof data.deviceCount === "number" ? data.deviceCount : undefined,
    deviceLimit: data.deviceLimit === true,
  };
}

// Remove this device from a paid email so another device can join.
export async function removeDevice(email: string, deviceId: string): Promise<{ ok: boolean; count?: number }> {
  const res = await fetch("/api/pay/device/remove", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), deviceId }),
  });
  const data = await readJson(res);
  return { ok: res.ok && data.ok === true, count: typeof data.count === "number" ? data.count : undefined };
}
