// RevenueCat (StoreKit / Play Billing) wrapper.
// - Keys come from EXPO_PUBLIC_REVENUECAT_IOS_KEY / _ANDROID_KEY (EAS secrets
//   at build time). No key = purchases disabled, preview unlock only.
// - react-native-purchases is loaded lazily so the app also runs without it.
// - NEVER invent a purchase: entitlement is active only when RevenueCat says so.
// - v1.0.1: no dynamic `import("react-native")` — Metro/Hermes can mishandle
//   dynamic imports of the framework package; use a static Platform import.
import { Platform } from "react-native";
export interface PurchaseState {
  configured: boolean;
  entitled: boolean;
  /** Local preview unlock (test builds / Spaces parity). NOT a real purchase. */
  previewUnlocked: boolean;
}

export async function checkEntitlement(entitlementId: string): Promise<PurchaseState> {
  const fallback: PurchaseState = { configured: false, entitled: false, previewUnlocked: false };
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Purchases = require("react-native-purchases").default;
    const key =
      Platform.OS === "ios"
        ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
        : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
    if (!key) return fallback;
    await Purchases.configure({ apiKey: key });
    const info = await Purchases.getCustomerInfo();
    const active = !!info.entitlements.active[entitlementId];
    return { configured: true, entitled: active, previewUnlocked: false };
  } catch {
    return fallback;
  }
}

export async function purchasePackage(entitlementId: string): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Purchases = require("react-native-purchases").default;
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages?.[0];
    if (!pkg) return false;
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return !!customerInfo.entitlements.active[entitlementId];
  } catch {
    return false;
  }
}
