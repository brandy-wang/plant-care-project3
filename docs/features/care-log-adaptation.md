# Feature: predictions adapt to care logs (story 3) — built with `/tdd-cycle` v1

> As an owner, I want to log "watered" or "soil still wet", so that the predictions adapt to each plant.

Code: `src/lib/model/care-log.ts`, `src/lib/model/predict-watering.ts`. Model maths: `docs/model-science.md#care-log-correction`.

Events are pure data: `{ day, kind }` where `day` is whole days since the plant was added (no clock access in
the model). The app turns logs into a **loss correction**, a multiplier on the predicted daily water loss.

## Acceptance criteria
| # | Criterion | Test file |
|---|---|---|
| AC1 | `wateringIntervals(events)` returns the days between consecutive `"watered"` events, ignoring `"still-wet"`; fewer than two waterings ⇒ `[]`; rejects a negative or non-integer `day`, or events out of order, with `RangeError`. | `care-log.test.ts` |
| AC2 | `lossCorrection(centralDays, intervals)` = `centralDays / mean(last 3 intervals)`, clamped to 0.5–2; no intervals ⇒ 1; a plant that dries in half the predicted time ⇒ 2. | `care-log.test.ts` |
| AC3 | `lossCorrection` takes an optional `stillWetAfterDays` (latest "still wet" check since the last watering); when the soil was still wet *after* the time the correction would predict, the correction is lowered to `centralDays / (stillWetAfterDays + 1)`. | `care-log.test.ts` |
| AC4 | `predictWatering(plant, env, { lossCorrection })` multiplies daily loss by the correction; default 1 leaves every existing prediction unchanged; `factors.lossCorrection` is reported; correction 2 ⇒ the pothos range roughly halves; rejects a correction outside 0.5–2. | `predict-watering.test.ts` |
