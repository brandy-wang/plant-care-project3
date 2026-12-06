# Skill run 2: `/tdd-cycle 7` with skill v2 (story 7: accuracy vs. a fixed schedule)

Same session as run 1 (Claude Code desktop app, Claude Opus 5.5, branch `hw5/skill-mcp`, 6 Dec 2026).
Claude followed `.claude/skills/tdd-cycle/SKILL.md` (v2). ✅ marks a v2 rule that changed what happened
compared with run 1.

Result: 3 acceptance criteria, 9 commits, 63 → 78 tests, Stryker 100 % on `accuracy.ts` and on the model.

| # | v2 step | ▶ Action → result | 💬 Note |
|---|---|---|---|
| 1 | Phase 1: explore | Read PRD story 7 and the accuracy-page line, the care-log output from run 1, `validate.ts`. `python3` computed the reference summary: hitRate 0.6667, model MAE 1.2108387060325823 d, schedule MAE 2.0 d. | |
| 2 | Phase 1: ACs + signatures | `docs/features/prediction-accuracy.md` with AC1–AC3, a **Commits** column, and the planned TypeScript signatures. | ✅ Signatures were written down *before* any code. |
| 3 | Phase 1: **approval gate** | Claude stopped: *"Approve story 7's acceptance criteria and signatures as written?"*. The user replied **"Approve, go"**. **commit** `2bc0a1d` | ✅ In run 1, v1 kept going without asking. 📸 Screenshot slot: the approval prompt. |
| 4 | AC1 red | Stub `scorePrediction` throws `not implemented` → **5 failing assertions** (`× is within range…`, `× counts both range ends as hits`, …). **commit** `aec2064` | ✅ Real red. Run 1's AC1 red was `Cannot find module`, with 0 tests run. |
| 5 | AC1 green | Range check + `\|central − actual\|` → 68 passed, typecheck ✓. **commit** `4c54332` | ✅ Typecheck now runs at every green. |
| 6 | AC2 red → green → refactor | Stub → 4 failing → `scheduleErrorDays` → 72 passed. Refactor named `DEFAULT_SCHEDULE_DAYS` and reused the model's `MIN/MAX_PREDICTION_DAYS` for the 1–60 bound. **commits** `8fb76a3`, `fb90fdd`, `da356e8` | |
| 7 | AC3 red | First draft of the custom-schedule test said `toBeCloseTo(3)`, a hand guess. Following the "compute unrounded" rule, `python3` gave **7/3 = 2.333…**, so the test was fixed *before* committing. Then 5 failing. **commit** `dd200de` | ✅ **The rule v2 added after HW4/run 1 caught a wrong expected value in this run.** Without it, green would have failed and looked like an implementation bug. |
| 8 | AC3 green | `accuracySummary` → 77 passed, typecheck ✓ (exit 0). **commit** `8a54f56` | |
| 9 | Phase 3: finish | Barrel `src/lib/accuracy/index.ts`, `npm test && npm run typecheck && npm run lint` → clean. | ✅ The barrel checklist item came from run 1. |
| 10 | Phase 3: Stryker | v2 requires it only for `src/lib/model/**`, but Claude also ran `npx stryker run --mutate src/lib/accuracy/accuracy.ts`. The first attempt failed with `EPERM listen` (the project's sandbox blocks local ports), so it was re-run outside the sandbox with permission → **97.73 %, 1 survivor**: `modelMaeDays < scheduleMaeDays` mutated to `<=` survived, meaning **no test covered a tie**. | A first tie test was wrong (it wasn't actually a tie). Claude noticed and rewrote it: central 7 vs. actual 6, and the 7-day schedule vs. 6, both 1 day off ⇒ `modelBetter: false`. |
| 11 | Stryker again | `accuracy.ts` **100 %** (44 killed); model **100 %** (133 killed). **commit** `e2f71d2` | |
| 12 | Commits column | Hashes written into the feature doc's table. **commit** `062718e` | ✅ Evidence is now in one table instead of a chat summary. |

## v1 vs. v2, side by side
| | Run 1 (v1, story 3) | Run 2 (v2, story 7) |
|---|---|---|
| Human checkpoint before code | none | approval gate, user approved |
| First red | `Cannot find module`, 0 assertions | 5 failing assertions via stub |
| Wrong expected values | none, but only because CLAUDE.md filled the gap | one hand guess (3 vs 7/3) caught before commit |
| Typecheck | once, at the end | at every green |
| Mutation testing | not in the skill; run afterwards, 1 survivor | in the skill; 1 survivor (tie) found and killed |
| Scope rule broken? | yes (`model-science.md`) | no |
| Evidence | free-form summary | Commits column in the feature doc |

## Ideas for v3 (not done)
- Extend `stryker.config.json`'s `mutate` to all of `src/lib/**`, so `accuracy.ts` is covered without a
  hand-written `--mutate` (needs approval: it's config).
- Ship a `scripts/ref.py` helper so reference values are reproducible, not one-off `python3 -c` calls.
- A `PostToolUse` hook that runs `npx vitest related` on every edited `src/lib` file.
