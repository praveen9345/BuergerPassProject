// BuergerPass payment wrapper (v1.1 — free download + lifetime IAP).
// Thin app-level wrapper over the shared RevenueCat code
// (@app-desk/shared/src/native/purchases), which covers BOTH iOS
// (StoreKit) and Android (Google Play Billing) with one implementation.
// v1.0 was a PAID download on both stores, so the paid-download
// grandfathering in the shared code applies to iOS and Android alike.
//
// TODO — still missing before this can take a real payment (see
// app/PAYMENT-V1.1.md):
//   1. RevenueCat API keys in EAS secrets:
//      EXPO_PUBLIC_REVENUECAT_IOS_KEY (iOS) and
//      EXPO_PUBLIC_REVENUECAT_ANDROID_KEY (Android). No key is invented
//      here — without them configurePurchases() returns false and the
//      Buy button stays hidden.
//   2. Store products: App Store Connect IAP "buergerpass_lifetime"
//      (non-consumable, €6.99) and the Google Play product with the
//      same id, both attached to RevenueCat entitlement "lifetime".
//   3. A sandbox test purchase on a real iPhone and a real Android
//      phone before release.
import {
  checkEntitlement,
  configurePurchases,
  detectPaidDownloadUnlock,
  getLifetimeOffering,
  getVoucherCode,
  purchasePackage,
  restorePurchases,
  saveVoucherCode,
} from "@app-desk/shared/src/native/purchases";

export const ENTITLEMENT_ID = "lifetime";
/** Store product id — must match App Store Connect AND Google Play. */
export const PRODUCT_ID = "buergerpass_lifetime";
export const PRICE_FULL_EUR = 6.99;
export const PRICE_LAUNCH_EUR = 4.99;
/** Launch price ends 23 Mar 2027 (matches the App Store price change). */
export const LAUNCH_ENDS = "2027-03-23";
/** AsyncStorage key of the app's saved state (paid-download detection). */
export const STORAGE_KEY = "german-native-v1";

/** Configure RevenueCat on app start. Returns false when no API key is set. */
export async function initPurchases(): Promise<boolean> {
  return configurePurchases();
}

export async function isEntitled(): Promise<boolean> {
  return (await checkEntitlement(ENTITLEMENT_ID)).entitled;
}

/** Buy the lifetime package; true only when RevenueCat confirms "lifetime". */
export async function purchaseLifetime(): Promise<boolean> {
  return (await purchasePackage(ENTITLEMENT_ID)).ok;
}

/** Restore a past lifetime purchase (new phone / reinstall). */
export async function restoreLifetime(): Promise<boolean> {
  return (await restorePurchases(ENTITLEMENT_ID)).ok;
}

/** Lifetime offering with the real store price, or null when not set up. */
export async function getLifetimePrice(): Promise<string | null> {
  const offering = await getLifetimeOffering(ENTITLEMENT_ID);
  return offering?.priceString ?? null;
}

/**
 * v1.0 paid-download buyers (iOS and Android) stay unlocked in v1.1.
 * Best-effort local check — see detectPaidDownloadUnlock() in the
 * shared wrapper for the new-device limitation.
 */
export async function isPaidDownloadBuyer(): Promise<boolean> {
  return detectPaidDownloadUnlock(STORAGE_KEY);
}

export { getVoucherCode, saveVoucherCode };
export { configurePurchases };

/** 5-device limit (see shared/src/native/deviceLimit.ts). */
export {
  MAX_DEVICES,
  deviceLabel,
  getOrCreateDeviceId,
  getRegisteredDevices,
  registerDevice,
  removeDevice,
} from "@app-desk/shared/src/native/deviceLimit";
export type { DeviceCheck, RegisteredDevice } from "@app-desk/shared/src/native/deviceLimit";
