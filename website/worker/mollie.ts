// Dependency-free Mollie API wrapper (fetch only, no SDK, no Node APIs).
// Runs in a Cloudflare Worker (Pages _worker.js), so this must stay
// platform-neutral: plain fetch + JSON.
import { CONFIG } from "./config";

export interface MollieAmount {
  value: string;
  currency: string;
}

export interface CreatePaymentInput {
  amount: string;
  currency: string;
  description: string;
  redirectUrl: string;
  webhookUrl: string;
  metadata: Record<string, unknown>;
  locale: string;
}

export interface MolliePayment {
  id: string;
  status: string;
  amount: MollieAmount;
  // Mollie keeps status "paid" after a refund; the refunded amount is the
  // signal (amountRefunded == amount means fully refunded).
  amountRefunded?: MollieAmount;
  amountRemaining?: MollieAmount;
  description?: string;
  metadata?: Record<string, unknown> | null;
  paidAt?: string | null;
  _links?: { checkout?: { href?: string } };
  [key: string]: unknown;
}

async function mollieFetch(
  key: string,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${CONFIG.mollieApiBase}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

export class MollieHttpError extends Error {
  status: number;
  constructor(status: number, what: string) {
    super(`mollie ${what} failed: ${status}`);
    this.status = status;
  }
}

function requireOk(res: Response, what: string): void {
  if (!res.ok) throw new MollieHttpError(res.status, what);
}

// Create a payment; returns the Mollie id + the checkout URL to redirect to.
export async function createPayment(
  key: string,
  input: CreatePaymentInput,
): Promise<{ id: string; checkoutUrl: string }> {
  const res = await mollieFetch(key, "/payments", {
    method: "POST",
    body: JSON.stringify({
      amount: { value: input.amount, currency: input.currency },
      description: input.description,
      redirectUrl: input.redirectUrl,
      webhookUrl: input.webhookUrl,
      metadata: input.metadata,
      locale: input.locale,
    }),
  });
  requireOk(res, "create payment");
  const data = (await res.json()) as MolliePayment;
  const checkoutUrl = data._links?.checkout?.href;
  if (!data.id || !checkoutUrl) throw new Error("mollie create payment: missing id/checkout url");
  return { id: data.id, checkoutUrl };
}

// Fetch a payment by id (fetch-to-confirm: the source of truth for status).
export async function getPayment(key: string, id: string): Promise<MolliePayment> {
  const res = await mollieFetch(key, `/payments/${encodeURIComponent(id)}`);
  requireOk(res, "get payment");
  return (await res.json()) as MolliePayment;
}

// Update an open payment (Mollie PATCH /v2/payments/{id}).
// Used to set the final redirectUrl once the payment id is known:
// the id is only assigned by Mollie at creation, so the redirect URL
// containing `?paid=1&payment={id}` cannot be set in the create call.
export async function updatePayment(
  key: string,
  id: string,
  patch: { redirectUrl?: string; webhookUrl?: string; description?: string; metadata?: Record<string, unknown> },
): Promise<MolliePayment> {
  const res = await mollieFetch(key, `/payments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  requireOk(res, "update payment");
  return (await res.json()) as MolliePayment;
}

// Refund a payment (amount optional = full refund).
export async function createRefund(
  key: string,
  id: string,
  amount?: MollieAmount,
): Promise<unknown> {
  const res = await mollieFetch(key, `/payments/${encodeURIComponent(id)}/refunds`, {
    method: "POST",
    body: JSON.stringify(amount ? { amount } : {}),
  });
  requireOk(res, "create refund");
  return res.json();
}
