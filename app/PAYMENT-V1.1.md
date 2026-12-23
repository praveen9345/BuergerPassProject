# BuergerPass payment — v1.1 (free download + lifetime IAP)

Status: **implemented in code only, NOT live, NOT tested on a real device.**
v1.0 (in App Review) is unchanged: a €6.99 paid download on iOS and
Android, no IAP. This is for the NEXT version (v1.1) on both platforms.

## What was implemented (2026-12-23, local only — not pushed)

- `shared/src/native/purchases.ts` — RevenueCat wrapper, iOS + Android
  (one implementation; only the API key differs per platform):
  `configurePurchases()` (once, on start), `checkEntitlement()`,
  `getLifetimeOffering()` (real store price), `purchasePackage()`,
  `restorePurchases()`, voucher-code storage (`save/getVoucherCode` —
  stored locally only, never unlocks anything), and
  `detectPaidDownloadUnlock()` (v1.0 paid buyers stay unlocked).
- `shared/src/native/Paywall.tsx` — paywall card, German + English:
  lifetime price from the store, launch badge (€4.99 until 23 Mar 2027),
  "everything included, no subscription", Buy, Restore, voucher field.
- `shared/src/native/Trainer.tsx` — Settings tab now shows the Paywall
  when locked; `isPro = entitled || preview || paidDownload`.
- `app/lib/purchases.ts` — BuergerPass wrapper: entitlement `lifetime`,
  product id `buergerpass_lifetime`, €6.99 full / €4.99 launch.
- `app/app/index.tsx` — `initPurchases()` on start; config gains
  `launchPriceLabel`. `app/app.json` — `extra.iapProductId`.
- Prices: lifetime €6.99 once; launch €4.99 until 23 Mar 2027, then
  €6.99 (matches the App Store temporary price change).

## 5-device limit (added 2026-12-23, local only — not pushed)

Decided by Nisha: **one purchase = up to 5 devices** (web, Android,
iOS, same email sign-in), family-friendly, with a simple way to remove
an old device in Settings — no sudden lockout.

- `shared/src/native/deviceLimit.ts` (new) — `MAX_DEVICES = 5`,
  `getOrCreateDeviceId()` (stable random id stored in AsyncStorage —
  no native device-id library is installed and no hardware id is
  collected), `registerDevice()` (already registered → allowed;
  fewer than 5 → adds this device; 5 already → NOT allowed until an
  old device is removed), `removeDevice()`, `getRegisteredDevices()`,
  `deviceLabel()`. The store is a small `DeviceStore` object so the
  server can replace the local list without touching the UI; server
  stubs `fetchDeviceListFromServer()` / `saveDeviceListToServer()`
  return null today ("no server yet").
- Gate: `isPro = preview || ((entitled || paidDownload) &&
  !deviceLimitReached)` in `shared/src/native/Trainer.tsx` — the
  preview unlock bypasses the limit (test builds only). A 6th device
  sees the Paywall with a clear German/English limit message, plus
  the device list in Settings to free a slot; removing a device
  re-registers this device immediately if a slot is free.
- `shared/src/native/Paywall.tsx` — "One purchase works on up to 5
  devices" (DE/EN) and the limit-reached message; `app/lib/purchases.ts`
  re-exports the device-limit helpers.
- **Honest limitation: there is NO server yet, so the list lives in
  AsyncStorage on each device only.** A second phone cannot see the
  first phone's registration, and reinstalling / clearing app data
  creates a new device id (a new slot). The limit is therefore
  enforced on-device only for now and can be bypassed by reinstalling.
  Real cross-device enforcement needs the server (see "Still missing"
  below) — do NOT claim it exists.

## Vouchers / discount codes

App Store promo codes and Google Play promo codes are redeemed **in the
store app** (App Store / Play Store), not inside this app — there is no
in-app validation and none was invented. The paywall's voucher field
only stores a code on the device for reference / marketing. For
marketing use: generate promo codes in App Store Connect / Google Play
Console after v1.1 is approved (Apple: 100 codes per version).

## Still missing — do NOT call payment live until all are done

### Both platforms
1. **RevenueCat project**: create the `lifetime` entitlement and the
   `buergerpass_lifetime` offering/package in RevenueCat.
2. **Sandbox test purchase** on a real iPhone AND a real Android phone
   (buy, restore on a second device, cancel/refund path).
3. **Paid-download grandfathering on a new device**: a v1.0 buyer on a
   fresh install cannot be detected locally. Proper fix is App Store
   receipt validation (iOS) / Play purchase history (Android) via a
   server — not implemented.
4. **5-device limit — server enforcement**: the purchase server must
   store the device list per account email (same email sign-in as the
   web Stripe purchase), count devices across web + Android + iOS,
   enforce the 5-device cap, and serve the remove-device action.
   Until then the limit is on-device only (see the section above) and
   a reinstall creates a new device id. Also still missing: the web
   Stripe purchase itself and the email sign-in in the app (the
   cross-platform unlock is planned, not built).

### iOS
- EAS secret `EXPO_PUBLIC_REVENUECAT_IOS_KEY` (RevenueCat iOS API key —
  do NOT invent; create it in RevenueCat, save as an EAS secret).
- App Store Connect: IAP product `buergerpass_lifetime`, non-consumable,
  €6.99, attached to entitlement `lifetime` in RevenueCat. Note: a
  non-consumable IAP has no introductory price — the €4.99 launch price
  is the IAP's price at launch, raised to €6.99 after 23 Mar 2027.
- Price change: v1.1 must change the app itself from paid (€6.99) to
  Free in App Store Connect, with the IAP as the paid unlock.

### Android
- EAS secret `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (RevenueCat Android
  API key — separate from the iOS key, do NOT reuse the iOS key).
- Google Play Console: in-app product `buergerpass_lifetime`
  (one-time product, €6.99), same product id as iOS, attached to
  RevenueCat entitlement `lifetime`.
- Google Play app must be created/published first (Play deployment was
  left aside on 2026-12-23 at the user's instruction) — the Play
  product cannot exist until the app exists in Play Console.
- Price change: same as iOS — v1.1 Android build becomes a free
  download with the IAP unlock; v1.0 Android is a paid download.
- Test with a Google Play license tester account before release.

## Verification done (2026-12-23, local only)
- `npm run typecheck` (`tsc --noEmit`): **PASS, 0 errors** — after
  `npm install` in `app/` and adding a local symlink
  `BuergerPassProject/node_modules -> app/node_modules` (gitignored;
  without it tsc cannot resolve react/react-native from `../shared`,
  a pre-existing repo setup issue — 66 module-resolution errors on
  untouched files too, none of them type errors in the new code).
- Babel transform of all 5 changed files with `babel-preset-expo`:
  **OK** (`app/index.tsx`, `app/lib/purchases.ts`,
  `shared/src/native/{Paywall,purchases,Trainer}.tsx`).
- `npx expo export --platform ios`: **NOT proven** — fails inside
  `node_modules/react-native` itself (codegen error on
  `VirtualViewExperimentalNativeComponent.js`, "Unable to determine
  event arguments for onModeChange"), a dependency-version mismatch
  from a fresh `npm install` with no lockfile. Not caused by the new
  payment code (bundling reached 1117 modules before failing in
  React Native's own file). A real build must go through the GitHub
  Actions pipeline, as usual.
- Side effect of verification: `babel-preset-expo ~13.0.0` was added
  to `app/package.json` devDependencies (babel.config.js already
  required it but it was not listed) and a `package-lock.json` was
  generated in `app/`. Both are local only, for the parent to review
  before any push.
- No device test, no purchase test, no sandbox purchase was run.
  Nothing was pushed to GitHub, deployed to Cloudflare, or submitted
  to Apple/Google. v1.0 remains untouched and in App Review.
