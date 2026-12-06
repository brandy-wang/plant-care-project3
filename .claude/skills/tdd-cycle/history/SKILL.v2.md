---
name: tdd-cycle
description: Implement one P3 user story (or one acceptance criterion) with strict red → green → refactor TDD in src/lib/**, committing each phase, with an approval gate, unrounded reference values, property tests and Stryker. Use when the user types /tdd-cycle <story number or criterion>, or asks to "TDD" model or logic code in the plant care app. Not for UI, routes or styling.
argument-hint: <story number, e.g. "7", or one acceptance criterion in quotes>
---

# /tdd-cycle (v2)

Build the requested logic for the plant care app test-first, one acceptance criterion (AC) per cycle.
v1 → v2 changes and the reasons for them: `CHANGELOG.md` in this folder.

## Input
`$ARGUMENTS` is a user-story number from `docs/PRD.md` (e.g. `7`) or the text of one acceptance criterion.
If it is empty, or names UI or route work, say this skill is for `src/lib/**` logic and ask what to build.

## Phase 1: Explore and plan (no code yet)
1. Read the story in `docs/PRD.md`, the relevant sections of `docs/model-science.md`, and the existing
   `src/lib/` code and tests you will build on. Run `npm test` and note the baseline count.
2. Write `docs/features/<feature-name>.md`: the story quote, then a table `| # | Criterion | Test file |
   Commits |` with AC1, AC2, …. Each criterion must be checkable by a test: concrete inputs and outputs,
   errors named by parameter.
3. Under the table, list the **planned public signatures** (types and functions, which file) and any new
   science constants.
4. **Stop and ask for approval** of the ACs and signatures. Continue only after the user says go (or edits).
   If the user's request already contains explicit approval ("go ahead without asking"), say so and continue.
   Then commit: `docs(features): story N acceptance criteria — <feature>`.

## Phase 2: One cycle per AC
For each AC in order:

**Red**
1. Compute every expected number with unrounded arithmetic (`python3 -c "…"`) and paste the full value or
   use `toBeCloseTo` with stated precision. Never chain hand-rounded intermediates.
2. Write the tests next to the code (`foo.ts` ↔ `foo.test.ts`), under `describe("ACn — …")`.
   - At least one **example test** that pins a concrete value.
   - A **fast-check property test** for every monotonic or bounds claim in the AC (e.g. "never later").
3. If the function doesn't exist yet, add a stub export with the final signature that throws
   `new Error("not implemented")`. Red must show **≥ 1 failing assertion**, not "Cannot find module" or
   "no tests". Property tests may pass while red: that's fine only if an example test fails.
4. Run `npx vitest run <test file>` and quote the failing test names.
   Commit: `test(<scope>): red — ACn <criterion>`.

**Green**
5. Write the minimum code to pass. Run `npx vitest run <test file>`, then `npm test && npm run typecheck`.
   Commit: `feat(<scope>): green — ACn <criterion>`.

**Refactor**
6. Name science constants (cite `docs/model-science.md`), remove duplication, extract helpers into
   `validate.ts` or similar. Behaviour must not change. New behaviour found mid-refactor gets its own red →
   green cycle. Run `npm test`. Commit: `refactor(<scope>): <what>`, or skip the step if there's nothing
   worth changing.

## Phase 3: Finish
1. Export new modules from their folder's `index.ts` barrel, if it has one.
2. Run `npm test && npm run typecheck && npm run lint`.
3. If anything under `src/lib/model/**` changed, run `npm run mutate`. Kill every survivor with a new test
   and commit `test(<scope>): kill surviving Stryker mutant(s) …`. Report the final score.
4. Fill the feature doc's **Commits** column with each AC's red/green/refactor short hashes and commit it.
5. Reply with: ACs done, test count before → after, mutation score, and anything left undone.

## Constraints
- May change: `src/lib/**`, `docs/features/**`, and `docs/model-science.md` (new constants only).
  Never UI (`src/app/**`), `package.json`, `CLAUDE.md` or `AGENTS.md`.
- Never write implementation code before its failing test has been run and committed.
- Follow CLAUDE.md conventions: named exports, kebab-case files, units in names, pure functions (no
  `Date.now()`, no I/O), `RangeError` naming the parameter for bad input.
- One AC per cycle. Don't batch several criteria into one red commit.
- Prefix shell commands with `export PATH=~/.local/node/bin:$PATH`.
- If a test is wrong rather than the code, say so, fix the test in its own commit, and explain why.
