# Feature: sitter today view (#36), built with strict TDD

> As a sitter, I want to see only today's tasks for the plants I'm watching, so that I don't have to learn the
> whole app. (PRD story 5)

Mockup: `docs/mockups/sitter-today/v1`. Builds on #35 (`shares`, `share_plants`, `acceptShare`).
Code: `src/lib/db/sitter.ts` (data), `src/lib/plants/record-care.ts` (sitter logging), `src/app/sitter/`.

A share is **active for a sitter on a day** when the sitter accepted it, it isn't revoked, and
`startsOn ≤ day ≤ endsOn`. Every sitter query and write is limited to active shares.

## Acceptance criteria
| # | Criterion | Test file |
|---|---|---|
| AC1 | `listSitterPlants(db, sitterId, today)` returns each plant on a share active for that sitter today (once, even if on two shares), with the share's end date and the plant's care events. Plants on shares that are not accepted by them, revoked, not started or ended, and the owner's other plants, are never returned. | `src/lib/db/sitter.test.ts` |
| AC2 | `logSitterCareEvent(db, sitterId, plantId, event)` logs `water`, `soil_wet` or `fertilize` with `actorRole: "sitter"` and `actorId: sitterId`, only on a plant actively shared with them on the event's date; otherwise it returns null and writes nothing. `repot` is refused (owner's job). | `src/lib/db/sitter.test.ts` |
| AC3 | `recordSitterCare(db, sitterId, plantId, kind, today)` behaves like `recordOwnerCare`: a double tap on the same day returns the first event, and a watering stores the model's range. Null when not allowed. | `src/lib/plants/record-care.test.ts` |
| AC4 | A sitter can't open, edit, delete or log owner care on a shared plant through the owner functions (`getPlant`, `updatePlant`, `deletePlant`, `logOwnerCareEvent`, `listCareEvents` all return null/false for the sitter's id). | `src/lib/db/sitter.test.ts` |
| AC5 | `/sitter` shows "Looking after … until …" and today's water and fertilize tasks for active shared plants, with Done / Soil still wet (water) and Done (fertilize); the owner's plant page shows "by your sitter". The invite page links to `/sitter` once joined; home links to it for users with active shares. | running app |
| AC6 | Playwright: owner shares a plant, sitter accepts, sitter sees the task and marks Done, owner sees "by your sitter". Needs `E2E_SITTER_EMAIL`. | `e2e/sitter-flow.spec.ts` |
