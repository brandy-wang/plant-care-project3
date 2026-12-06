---
name: story-check
description: Check whether the current code meets one user story from docs/PRD.md and report what is met, partial, missing, or still needs a check in the running app, with file and test evidence. Read-only. Use when the user runs /story-check with a story number, or asks whether a story is done.
argument-hint: "<story number, 1-7>"
allowed-tools: Read, Grep, Glob, Bash(npx vitest run:*), Bash(git log:*), Bash(git status)
---

# /story-check (v2)

Check user story **$ARGUMENTS** against the code as it is right now, and report what is there and
what is missing. This is a read-only audit: it never changes code, tests, or docs, and it leaves
`git status` exactly as it found it. What changed from v1 and why: `CHANGELOG.md` in this folder.

## Steps

1. **Find the story.** Read the numbered list under "User stories" in `docs/PRD.md` and take story
   $ARGUMENTS. If no number was given or it doesn't exist, list the stories and stop.
2. **Collect the criteria, and label where each one came from.**
   - **Written:** acceptance criteria in `docs/features/` that name this story (e.g. `AC1`…`AC5`).
     Use them as written.
   - **Derived:** then check the story text itself. For each thing it promises a *user* that no
     written criterion covers (an action they can take, something they can see), add a criterion
     and mark it **(derived)**.
   - Derive only from the story text and the PRD's roles. Never derive criteria from the code, a
     plan, or tests: criteria copied from the implementation always come out "Met" and prove
     nothing.
3. **Look for evidence for each criterion.**
   - Implementation: Grep/Glob `src/` for the functions, components, and routes involved. Note the
     file and line.
   - Logic tests: find the matching `*.test.ts(x)` files and run only those, **from the repository
     root**, with exactly `npx vitest run <file> <file>`. Don't `cd`, don't add a `PATH` prefix, and
     don't chain other commands: running from a subfolder writes a cache into `src/`.
   - UI: per CLAUDE.md, pages are checked by running the app, not by unit tests. If a browser tool
     (the Playwright MCP) is available and the app is running, open the page and check the criterion
     there; ask the user for the URL if you don't know it. Otherwise don't guess: mark it
     **Needs check** and say exactly what to look at.
4. **Classify each criterion.**
   - **Met:** implemented, and verified this session: a logic test passed, or you saw it work in
     the browser.
   - **Partial:** implemented, but a test fails or only part of the criterion is done.
   - **Missing:** no implementation found.
   - **Needs check:** a UI criterion that exists in code but wasn't verified in a browser.
5. **Report** in the format below. Before finishing, run `git status` and confirm nothing changed.

## Report format

```
## Story <N>: <short title>
> <story text>

| # | Criterion | Source | Status | Evidence |
|---|---|---|---|---|
| AC1 | … | written / derived | Met / Partial / Missing / Needs check | `src/…:line`; 4 tests pass |

**Summary:** <counts by status>. <one sentence: can a user do what the story says today?>
**Next steps:** up to 3, most important first.
```

## Constraints

- Read-only. Never edit, create, or delete files, and never commit.
- A test counts as evidence only if you ran it in this session and it passed.
- Don't guess. If you can't find something, write "not found" and say where you looked.
- Cite real paths and test names; never invent them.
- One table row per criterion, with evidence of 15 words or fewer: a file and line plus a test count,
  not full test names. Keep the whole report under 40 lines.
- Don't paste test output into the report; just the pass/fail counts.
