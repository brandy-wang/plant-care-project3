# Skill run 1: `/tdd-cycle 3` with skill v1 (story 3: predictions adapt to care logs)

Claude Code desktop app (Code tab), model Claude Opus 5.5, branch `hw5/skill-mcp`, Sunday 6 Dec 2026.
Claude followed `.claude/skills/tdd-cycle/history/SKILL.v1.md` step by step. Entries are condensed from the
transcript: **▶ action**, **→ result**, then a 💬 note. ⚠️ marks friction that fed into v2.

Result: 4 acceptance criteria, 13 commits, 42 → 63 tests, Stryker 100 % (after one fix v1 didn't ask for).

| # | Skill step | ▶ Action → result | 💬 Note |
|---|---|---|---|
| 1 | Read context | Read PRD story 3, `docs/model-science.md`, `predict-watering.ts`, `validate.ts`, test style. Baseline `npm test` → 42 passed. | |
| 2 | Write ACs | `docs/features/care-log-adaptation.md`: AC1 intervals, AC2 correction, AC3 still-wet cap, AC4 `predictWatering` option. **commit** `f9a9922` | ⚠️ v1 says "show it to the user" but not "wait for approval". Claude carried straight on and designed a 4-file API change with no review. CLAUDE.md asks for Plan mode for >2 files. |
| 3 | AC1 red | `care-log.test.ts` → `Error: Cannot find module './care-log'` · `Tests no tests`. **commit** `a18ea89` | ⚠️ v1 allows "missing export" as red, so **zero assertions ran**. A typo in the expected values would not have shown up until green. |
| 4 | AC1 green | `care-log.ts` `wateringIntervals` → 5/5, suite 47 passed. **commit** `132854a` | No refactor needed. |
| 5 | AC2 red | Reference value: `python3` gave central 10.734967… d, so correction 1.3418709… → `lossCorrection is not a function` ×6. **commit** `bc8b7d5` | ⚠️ Unrounded maths only happened because CLAUDE.md says so. v1 is silent, and this is the exact trap that caused a false red in HW4 AC5. |
| 6 | AC2 green | Clamp to 0.5–2 → 53 passed. **commit** `7249ee1` | |
| 7 | AC2 refactor | Named `CORRECTION_WINDOW`, `MIN/MAX_LOSS_CORRECTION`, added a *Care-log correction* section to `docs/model-science.md`. **commit** `0c2dd87` | ⚠️ **v1's constraint was broken**: "only `src/lib/**` and `docs/features/**`". CLAUDE.md requires every constant to cite `model-science.md`, so the two rule sets conflict. |
| 8 | AC3 red | 4 failing, 1 passing ("does nothing when check came before" is a guard). **commit** `dceb204` | ⚠️ The test calls `lossCorrection(a, b, c)` on a 2-arg function. Vitest doesn't typecheck, and v1 runs `typecheck` only at the very end. |
| 9 | AC3 green + refactor | Still-wet cap → 58 passed. Extracted `assertWholeDays` and `mean`. **commits** `5178ef6`, `cef2d99` | |
| 10 | AC4 red | 3 failing, 9 passing. **commit** `7c7d8db` | ⚠️ The new fast-check property ("larger correction never later") **passed during red**, because the option was ignored. v1 doesn't mention property tests at all, so Claude added it only because of CLAUDE.md. |
| 11 | AC4 green | `predictWatering(plant, env, { lossCorrection })`, `factors.lossCorrection`, barrel export → 63 passed. **commit** `879ad97` | ⚠️ v1 never mentions the `src/lib/model/index.ts` barrel, so it was nearly forgotten. |
| 12 | Finish | `npm test && npm run typecheck && npm run lint` → all clean. v1 ends here. | |
| 13 | *(not in v1)* Stryker | `npm run mutate` → **99.25 %, 1 survivor**: the out-of-order `RangeError` message mutated to `""` survived. Added `toThrow(/day must not go backwards/)` → 100 %. **commit** `0d860b9` | ⚠️ **v1 would have shipped a surviving mutant.** CLAUDE.md requires Stryker after model changes, but the skill never says so. |

## What to change in v2 (and why)
| Problem in run 1 | v2 change |
|---|---|
| Went from ACs to a 4-file API change without review | **Approval gate**: stop after the ACs + planned signatures and wait for "go" |
| Red with "Cannot find module" ran zero assertions | Red needs **≥ 1 failing assertion**. Add a stub export (`throw new Error("not implemented")`) first if needed |
| Property test passed vacuously during red | Say so explicitly. Every AC also needs an example test that fails |
| Reference values: unrounded maths wasn't required | Explicit step: compute expected values with `python3 -c`, paste them unrounded |
| Scope rule conflicted with the CLAUDE.md citation rule | Allow `docs/model-science.md` for new constants |
| Typecheck ran only at the end | `npm run typecheck` at every green |
| Stryker missing | Required when `src/lib/model/**` changes. Kill survivors with a `test(...)` commit |
| Barrel export nearly forgotten | Checklist item: export new modules from the folder's `index.ts` |
| Summary was free-form | Write each AC's red/green/refactor hashes into the feature doc's table |
