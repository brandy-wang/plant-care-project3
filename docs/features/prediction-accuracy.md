# Feature: prediction accuracy vs. a fixed schedule (story 7), built with `/tdd-cycle` v2

> As an owner, I want to see how accurate past predictions were compared with a fixed schedule, so that I
> know whether the model works.

Code: `src/lib/accuracy/`. Data: one record per completed watering interval. The record holds the prediction
made at the previous watering and the interval the owner actually observed (from story 3's care log).

## Acceptance criteria
| # | Criterion | Test file | Commits |
|---|---|---|---|
| AC1 | `scorePrediction(record)` returns `{ withinRange, errorDays }`: `withinRange` is true when `earliestDays ≤ actualDays ≤ latestDays` (inclusive), and `errorDays = \|centralDays − actualDays\|`. Rejects `actualDays` that isn't a whole number ≥ 1 with `RangeError` naming `actualDays`. | `accuracy.test.ts` | red `aec2064` · green `4c54332` |
| AC2 | `scheduleErrorDays(actualDays, scheduleDays = 7)` = `\|scheduleDays − actualDays\|`. The default 7 is the common "water once a week" rule. Rejects `scheduleDays` outside 1–60. | `accuracy.test.ts` | red `8fb76a3` · green `fb90fdd` · refactor `da356e8` |
| AC3 | `accuracySummary(records, scheduleDays = 7)` returns `{ count, hitRate, modelMaeDays, scheduleMaeDays, modelBetter }`. Empty input ⇒ `count 0` and `null` for the rest. Reference: 3 pothos records (9–13 d / central 10.735 d / actual 11; 9–13 / 10.735 / 8; 4–7 / 5.367 / 6) ⇒ hitRate 2/3, model MAE 1.2108387 d, schedule MAE 2 d, `modelBetter: true`. Properties: `0 ≤ hitRate ≤ 1`; both MAEs ≥ 0; if every actual equals the schedule, schedule MAE = 0 and `modelBetter` is false unless the model is also exact. | `accuracy.test.ts` | red `dd200de` · green `8a54f56` · Stryker fix `e2f71d2` |

## Planned public signatures (`src/lib/accuracy/accuracy.ts`, barrel `src/lib/accuracy/index.ts`)
```ts
export const DEFAULT_SCHEDULE_DAYS = 7;
export type AccuracyRecord = { earliestDays: number; latestDays: number; centralDays: number; actualDays: number };
export type PredictionScore = { withinRange: boolean; errorDays: number };
export type AccuracySummary =
  | { count: 0; hitRate: null; modelMaeDays: null; scheduleMaeDays: null; modelBetter: null }
  | { count: number; hitRate: number; modelMaeDays: number; scheduleMaeDays: number; modelBetter: boolean };
export function scorePrediction(record: AccuracyRecord): PredictionScore;
export function scheduleErrorDays(actualDays: number, scheduleDays?: number): number;
export function accuracySummary(records: readonly AccuracyRecord[], scheduleDays?: number): AccuracySummary;
```
No new science constants. The 7-day schedule is a product baseline, not a model constant, so it lives in
`accuracy.ts` rather than `docs/model-science.md`. Not under `src/lib/model/`, so Stryker isn't required.

## Result
Tests 63 → 78. Stryker on `accuracy.ts`
(run by hand with `--mutate`, since the config covers only the model): 97.73 % → **100 %** after the tie test.
Model Stryker is still 100 %.
