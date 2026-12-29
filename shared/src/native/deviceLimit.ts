// 5-device limit for a BuergerPass purchase (v1.1).
// One purchase unlocks web + Android + iOS with the same email sign-in.
// Decided by Nisha 2026-12-23: max 5 devices per purchase, family-friendly,
// with a simple way to remove an old device in Settings — no sudden lockout.
//
// HONEST STATUS — READ BEFORE SHIPPING:
// There is NO server yet. The device list below is stored in AsyncStorage
// ON THIS DEVICE ONLY, so today it can only see this device's own
// registration: a second phone cannot see the first phone's entry, and
// reinstalling / clearing app data creates a new device id (a new slot).
// The limit is therefore enforced on-device only for now and can be
// bypassed by reinstalling. That is a placeholder, not real enforcement.
//
// The code is structured so the server can take over without touching the
// UI: `DeviceStore` is the only place that reads/writes the list.
// When the server exists, replace `localDeviceStore` with a server
// store that fetches/stores the list per account email
// (see `fetchDeviceListFromServer` / `saveDeviceListToServer` stubs
// below — they return null today, which means "no server, use local").
// The server then owns: the 5-device count across all devices, the
// remove-device action, and the email sign-in that ties a purchase to
// an account. See app/PAYMENT-V1.1.md ("5-device limit") for the rest
// of the missing pieces. Do NOT claim server enforcement exists.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

/** Max devices per purchase — decided by Nisha, 2026-12-23. */
export const MAX_DEVICES = 5;

/** AsyncStorage key for this device's stable id (created once, kept). */
export const DEVICE_ID_KEY = "app-desk:device-id";
/** AsyncStorage key for the (local, placeholder) registered-device list. */
export const DEVICES_KEY = "app-desk:devices";

export interface RegisteredDevice {
  /** Stable id of the device (random UUID stored on first launch). */
  id: string;
  /** Human label, e.g. "Android device" / "iPhone / iPad". */
  name: string;
  /** Platform: "ios" | "android" | "web". */
  platform: string;
  /** When the device was first registered (ms since epoch). */
  addedAt: number;
  /** Last launch that confirmed this device (ms since epoch). */
  lastSeenAt: number;
}

export interface DeviceCheck {
  /** True when this device may use the purchase. */
  allowed: boolean;
  /** This device's id. */
  thisDeviceId: string;
  /** Registered devices (local list today; server list once it exists). */
  devices: RegisteredDevice[];
  /** True when the 5-device limit is reached and this device is not on it. */
  limitReached: boolean;
}

// ---------------------------------------------------------------------------
// Server hooks (NOT implemented — stubs, return null = "no server yet")
// ---------------------------------------------------------------------------
// When the purchase server exists, these talk to it (same email sign-in
// as the web Stripe purchase) and return the account's device list.
// Until then they return null and the local store below is used.
export async function fetchDeviceListFromServer(
  _accountEmail: string,
): Promise<RegisteredDevice[] | null> {
  // TODO (server): GET /devices?email=… — returns the account's list.
  return null;
}

export async function saveDeviceListToServer(
  _accountEmail: string,
  _devices: RegisteredDevice[],
): Promise<boolean> {
  // TODO (server): POST /devices — persists the account's list.
  return false;
}

// ---------------------------------------------------------------------------
// Local store (placeholder — see the header note)
// ---------------------------------------------------------------------------
const localDeviceStore = {
  async load(): Promise<RegisteredDevice[]> {
    try {
      const raw = await AsyncStorage.getItem(DEVICES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as RegisteredDevice[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  async save(devices: RegisteredDevice[]): Promise<void> {
    try {
      await AsyncStorage.setItem(DEVICES_KEY, JSON.stringify(devices));
    } catch {
      // Storage failure must never block the app.
    }
  },
};

function newDeviceId(): string {
  // Random UUID-style id. No native device-id library is installed
  // (no expo-application / expo-device dependency), and a hardware id
  // must not be collected without a privacy basis — a stored random id
  // is enough for the local placeholder and for the server later.
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
}

/** This device's stable id — created once on first launch, then reused. */
export async function getOrCreateDeviceId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = newDeviceId();
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    // If storage fails, fall back to a session-only id (never persisted).
    return `session-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)}`;
  }
}

function deviceName(): string {
  return Platform.OS === "ios" ? "iPhone / iPad" : Platform.OS === "android" ? "Android device" : "Web browser";
}

/** Registered devices (local list today). */
export async function getRegisteredDevices(): Promise<RegisteredDevice[]> {
  return localDeviceStore.load();
}

/**
 * Register this device against the purchase. Call after the purchase
 * is confirmed (entitlement / paid download).
 * - Already registered → just updates lastSeen, allowed.
 * - Fewer than 5 registered → adds this device, allowed.
 * - 5 already registered and this device is not one of them → NOT
 *   allowed; the user must remove an old device in Settings first.
 * No sudden lockout: an already-registered device is never kicked off
 * by another device registering.
 */
/** Pure 5-device decision, unit-tested: already-registered always allowed,
 * new device allowed only below MAX_DEVICES. */
export function deviceDecision(devices: readonly RegisteredDevice[], thisDeviceId: string):
  { allowed: boolean; limitReached: boolean; alreadyRegistered: boolean } {
  const alreadyRegistered = devices.some((d) => d.id === thisDeviceId);
  if (alreadyRegistered) return { allowed: true, limitReached: false, alreadyRegistered };
  if (devices.length >= MAX_DEVICES) return { allowed: false, limitReached: true, alreadyRegistered };
  return { allowed: true, limitReached: false, alreadyRegistered };
}

export async function registerDevice(): Promise<DeviceCheck> {
  const thisDeviceId = await getOrCreateDeviceId();
  const devices = await localDeviceStore.load();
  const now = Date.now();
  const existing = devices.find((d) => d.id === thisDeviceId);
  if (existing) {
    existing.lastSeenAt = now;
    await localDeviceStore.save(devices);
    return { allowed: true, thisDeviceId, devices, limitReached: false };
  }
  if (devices.length >= MAX_DEVICES) {
    return { allowed: false, thisDeviceId, devices, limitReached: true };
  }
  const entry: RegisteredDevice = {
    id: thisDeviceId,
    name: deviceName(),
    platform: Platform.OS,
    addedAt: now,
    lastSeenAt: now,
  };
  const next = [...devices, entry];
  await localDeviceStore.save(next);
  return { allowed: true, thisDeviceId, devices: next, limitReached: false };
}

/**
 * Remove a device from the list, freeing its slot. Used from Settings
 * ("Remove this device" / remove an old device). Removing the device
 * the user is on locks that device out until it registers again
 * (it re-registers on next unlock check if a slot is free).
 */
export async function removeDevice(deviceId: string): Promise<RegisteredDevice[]> {
  const devices = await localDeviceStore.load();
  const next = devices.filter((d) => d.id !== deviceId);
  await localDeviceStore.save(next);
  return next;
}

/** Short label for a device in Settings, e.g. "Android device · 23 Dec 2026". */
export function deviceLabel(d: RegisteredDevice, thisDeviceId: string): string {
  const date = new Date(d.addedAt).toLocaleDateString();
  const mine = d.id === thisDeviceId ? " · this device" : "";
  return `${d.name} · ${date}${mine}`;
}
