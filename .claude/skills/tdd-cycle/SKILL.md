---
name: tdd-cycle
description: Implement one P3 user story (or one acceptance criterion) with strict red → green → refactor TDD in src/lib/**, committing each phase. Use when the user types /tdd-cycle <story number or criterion>, or asks to "TDD" a model/logic feature of the plant care app.
argument-hint: <story number, e.g. "3", or one acceptance criterion in quotes>
---

# /tdd-cycle (v1)

Build the requested logic for the plant care app test-first, one acceptance criterion at a time.

## Input
`$ARGUMENTS` is a user-story number from `docs/PRD.md` (e.g. `3`) or the text of one acceptance criterion.
If it is empty, ask which story.

## Steps
1. **Read context.** Read the story in `docs/PRD.md`, the relevant parts of `docs/model-science.md`, and the
   existing code under `src/lib/` you will build on.
2. **Write acceptance criteria.** Create `docs/features/<feature-name>.md` with the story quote and a table
   of numbered criteria (AC1, AC2, …), each with the test file that will cover it. Show it to the user.
3. **For each criterion, run one cycle:**
   1. **Red** — write the failing test(s) next to the code (`foo.ts` ↔ `foo.test.ts`). Run
      `npx vitest run <file>` and confirm it fails for the right reason (assertion, or missing export).
      Commit: `test(<scope>): red — <criterion>`.
   2. **Green** — write the minimum code to pass. Run the file's tests, then `npm test`.
      Commit: `feat(<scope>): green — <criterion>`.
   3. **Refactor** — name constants, remove duplication, keep behaviour identical. Run `npm test`.
      Commit: `refactor(<scope>): <what>` (skip if there is nothing worth changing).
4. **Finish.** Run `npm test && npm run typecheck && npm run lint`. Summarise the commits made.

## Constraints
- Only `src/lib/**` and `docs/features/**` may change. No UI, no route handlers.
- Never write implementation code before its failing test exists and has been run.
- Follow CLAUDE.md conventions: named exports, kebab-case files, `RangeError` naming the parameter for bad
  input, units in names.
- Prefix shell commands with `export PATH=~/.local/node/bin:$PATH`.

## Expected output
A feature doc, a red/green(/refactor) commit trio per criterion, all tests passing, and a short summary
listing each criterion with its commits.
