# Question banks — source of truth, import at build time

Do NOT copy the full banks into this folder. They live in the Spaces, which
are the verified, daily-checked originals. Copying them would create a second
version that goes stale the moment the catalogue / FAA data changes.

## Canonical locations (read-only — never edit the Spaces by hand)

| App | File(s) | Verified 2026-12-21 |
|---|---|---|
| Part 107 | `~/workspace/ts-spaces/part-107-drone-test-prep/client/src/data/questions.ts` (120 rows) + `questions-extra.ts` (280 rows) | **400 rows**: Regulations 192, Operations 88, Airspace 80, Weather 20, Loading 20. Every row: 3 choices, explanation + citation. |
| German | `~/workspace/ts-spaces/german-citizenship-test-trainer/client/src/data/questions.json` | **460 rows**: 300 general + 16 × 10 state. Keys: id, n, section, state, topic, text, options, correct, picture. |

Verify with: `node scripts/verify-banks.mjs` (from `~/workspace/native-build/`).

## How the native build consumes them

1. A build-time import step (to be written when the Expo app is created)
   reads the canonical files above and converts them to the shared
   `Question` type in `packages/shared/src/types.ts`.
2. Part 107 rows are tuples `[id, topic, acs, text, [3 choices], correct,
   explanation, citation, chart?]` — map `acs` → `code`.
3. German rows are JSON objects — map `options` → `choices`, keep `state`
   and `picture` → `chart`.
4. The step must FAIL the build if: row count ≠ expected (400 / 460),
   any row has the wrong number of choices, a `correct` index out of range,
   or duplicate ids. That is the data-quality gate Nisha required
   ("no compromise in quality").
5. The Chicago sectional excerpt (`client/src/assets/chicago-sectional-excerpt.jpg`
   in the Part 107 Space) is FAA public-domain material; reuse the same file,
   labelled with its edition date, and refresh it every 56 days.

## Samples in this folder

`part107-sample.json` and `german-sample.json` contain 2 real-format rows
each, taken from the canonical banks, for shape-checking only. They are NOT
the bank — never ship an app with only these.
