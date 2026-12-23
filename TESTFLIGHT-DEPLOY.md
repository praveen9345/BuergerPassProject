# BuergerPass — Automatic TestFlight Deploy

Workflow: `.github/workflows/deploy-buergerpass-testflight.yml`
App: BuergerPass, bundle `com.appdesk.einbuergerungstest`, Apple Team `8Z24V83N53`
Build workflow: `.github/workflows/build-buergerpass-ios.yml` (produces artifact
`BuergerPass-iOS-Signed-IPA`)

## What it does

1. Waits for the iOS build workflow to finish successfully on `main`.
2. Downloads that run's signed `.ipa` artifact — never a hard-coded run
   number, so every new successful build deploys itself. (Run #16, which
   passed on 23 Dec 2026, was only the first proof; it is not referenced
   anywhere in the workflow.)
3. Uploads the `.ipa` to TestFlight with the App Store Connect API key.

It can also be run manually (Actions → "BuergerPass Deploy to TestFlight" →
Run workflow) to re-upload an earlier build: give the build run's numeric
run ID (the long number in its Actions URL, not the small `#16` number), or
leave it empty to use the latest successful build.

**Important:** the automatic trigger only fires once this workflow file is
on the default branch (`main`). Push it to `main` first; manual runs work
before that.

## Secrets it needs

All in the repo: Settings → Secrets and variables → Actions. No secret
value is in any file in this repo.

| Secret | Value |
|---|---|
| `APP_STORE_CONNECT_API_KEY_ID` | Key ID `462GKQH9ZK` (key "BuergerPass TestFlight Upload", App Manager, created 23 Dec 2026) |
| `APP_STORE_CONNECT_ISSUER_ID` | Issuer ID from App Store Connect → Users and Access → Keys |
| `APP_STORE_CONNECT_API_KEY` | Full text of the `AuthKey_462GKQH9ZK.p8` file (downloaded once only — Apple will not show it again; keep a safe copy outside the repo) |

The build workflow's signing secrets (`BUILD_CERTIFICATE_BASE64`,
`BUILD_PROVISION_PROFILE_BASE64`, `IOS_BUNDLE_IDENTIFIER`,
`KEYCHAIN_PASSWORD`, `P12_PASSWORD`) are not needed by this deploy
workflow.

## How it triggers

- **Automatic:** `workflow_run` on completion of "BuergerPass iOS Signed
  IPA Build" with conclusion `success`, branch `main`.
- **Manual:** `workflow_dispatch`, optional `run_id` input (see above).

Runner: `macos-26-intel`, matching the build workflow, so the Xcode /
toolchain behaviour does not drift with `macos-latest`.

Cross-run download: `actions/download-artifact` can only fetch artifacts
from the same run, so the workflow uses
`dawidd6/action-download-artifact@v3` with `run_id` (or
`workflow_conclusion: success` for the latest successful run). Upload:
`apple-actions/upload-testflight-build@v5` (verified 23 Dec 2026).

`wait-for-processing: false` is set on purpose: with the default (`true`)
the upload action checks TestFlight "Test Information" before uploading
and fails if it is still empty on a first release. The upload therefore
succeeds first, and processing is checked in App Store Connect.

## What still has to happen in App Store Connect

Uploading to TestFlight is **not** App Store publishing. Before the first
version can go to the App Store, these are still needed in App Store
Connect (https://appstoreconnect.apple.com/):

1. **App record** — an app for BuergerPass with bundle
   `com.appdesk.einbuergerungstest` must exist. If it does not, create it
   (My Apps → + → New App). The upload will fail if there is no matching
   app record.
2. **TestFlight processing** — after upload, Apple processes the build
   (usually 10–30 minutes). It then appears under TestFlight in App Store
   Connect. Install it with the TestFlight app on an iPhone and test it
   before submitting for review.
3. **TestFlight Test Information** — fill in Beta App Description,
   Feedback Email, and primary locale (TestFlight → Test Information),
   otherwise later uploads with processing checks, and external testing,
   will be blocked.
4. **Paid Apps Agreement, tax and banking** — for a paid app (€6.99 once /
   launch €4.99), complete Agreements, Tax, and Banking in App Store
   Connect. This needs Nisha's bank/tax details and cannot be done by
   the workflow.
5. **Store listing** — name, subtitle, description, keywords, category
   (Education), support URL (https://buergerpass.pages.dev/), privacy
   policy URL, age rating, and screenshots. Screenshots are not in this
   repo yet.
6. **Submit for review** — in App Store Connect, add the tested build to
   the version, answer the export-compliance / content questions, and
   submit. Apple review usually takes 1–3 days. Only after approval can
   the version be released to the App Store.

## Checking a deploy

Actions → "BuergerPass Deploy to TestFlight" → the run. Success means
the `.ipa` reached App Store Connect; it does **not** mean the app works
on a phone — that still needs a TestFlight install and test.
