---
name: story-check
description: Check whether the current code meets one user story from docs/PRD.md and report what is met, partial, and missing, with file and test evidence. Read-only. Use when the user runs /story-check with a story number, or asks whether a story is done.
argument-hint: "<story number, 1-7>"
allowed-tools: Read, Grep, Glob, Bash(npm test:*), Bash(npx vitest run:*), Bash(git log:*), Bash(git status)
---

# /story-check (v1)

Check user story **$ARGUMENTS** against the code as it is right now, and report what is there and
what is missing. This is a read-only audit: it never changes code, tests, or docs.

## Steps

1. **Find the story.** Read the numbered list under "User stories" in `docs/PRD.md` and take story
   $ARGUMENTS. If no number was given or it doesn't exist, list the stories and stop.
2. **Find its acceptance criteria.** Search `docs/features/` and `docs/plans/` for the story
   (by number, "story N", or its wording). Use criteria written there (e.g. `AC1`…`AC5`).
   If none are written, derive 2–5 testable criteria from the story text itself and mark each one
   **(derived)**.
3. **Look for evidence for each criterion.**
   - Implementation: Grep/Glob `src/` for the functions, components, and routes involved. Note the
     file and line.
   - Tests: find the matching `*.test.ts(x)` file and the test names that check this criterion.
   - Run only those tests: `npx vitest run <file>`. Record pass or fail.
4. **Classify each criterion.**
   - **Met:** implemented, and a test that checks it ran and passed.
   - **Partial:** implemented but untested, a test fails, or only part of the criterion is done.
   - **Missing:** no implementation found.
5. **Report** in the format below.

## Report format

```
## Story <N>: <short title>
> <story text>

| # | Criterion | Status | Evidence |
|---|---|---|---|
| AC1 | … | Met / Partial / Missing | `src/…:line`; test "…" (pass/fail) |

**Summary:** <x> met, <y> partial, <z> missing. <one sentence: is the story done for a user?>
**Next steps:** up to 3, most important first.
```

## Constraints

- Read-only. Never edit, create, or delete files, and never commit.
- A test counts as evidence only if you ran it in this session and it passed.
- Don't guess. If you can't find something, write "not found" and say where you looked.
- Cite real paths and test names; never invent them.
- Keep the report under 40 lines.
