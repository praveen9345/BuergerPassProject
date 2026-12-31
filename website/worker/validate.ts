// Validation + amount math for Mollie website payments (BuergerPass).
// Pure functions, no I/O — shared by the worker and unit-tested directly.
import { CONFIG } from "./config";

// Normalise an email for storage/lookup: trim + lowercase.
export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

// Simple, robust email check: one @, non-empty local + domain parts,
// a dot in the domain, no spaces, and sane length limits.
export function isValidEmail(email: unknown): boolean {
  const e = normalizeEmail(email);
  if (e.length < 3 || e.length > 254) return false;
  if (/\s/.test(e)) return false;
  const parts = e.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts as [string, string];
  if (!local || !domain) return false;
  if (local.length > 64 || domain.length > 253) return false;
  if (!domain.includes(".")) return false;
  if (domain.startsWith(".") || domain.endsWith(".")) return false;
  if (local.startsWith(".") || local.endsWith(".")) return false;
  if (domain.includes("..") || local.includes("..")) return false;
  if (/^[a-z0-9._%+-]+$/.test(local) === false) return false;
  if (/^[a-z0-9.-]+$/.test(domain) === false) return false;
  return true;
}

// Mollie wants amounts as strings with exactly 2 decimals.
export function formatAmount(value: string | number): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) throw new Error("invalid amount");
  return n.toFixed(2);
}

// Launch price applies until launchEnd (inclusive, UTC calendar date),
// regular price from the next day.
export function currentAmount(now: Date = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return day <= CONFIG.launchEnd ? formatAmount(CONFIG.priceLaunch) : formatAmount(CONFIG.priceRegular);
}

// Display price for the pay button, e.g. "€4.99".
export function displayPrice(now: Date = new Date()): string {
  return `€${currentAmount(now)}`;
}
