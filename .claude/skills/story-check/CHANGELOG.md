# /story-check changelog

## v2 (2026-12-06)
Based on the two real v1 runs in [`docs/hw5/chenxi/skill-runs.md`](../../../docs/hw5/chenxi/skill-runs.md).

| Problem seen in v1 | Change in v2 |
|---|---|
| Story 2: derived criteria were copied from the plan and code, so they could only come out "Met" | Derive criteria **only from the story text and roles**, never from code, plans or tests. Every criterion now has a **Source** column (written / derived). |
| Story 2: the plant page could never be "Met", because CLAUDE.md checks UI by running the app, not by unit tests | New status **Needs check** for UI that exists but wasn't seen working. If the Playwright MCP is available and the app is running, check the page in the browser instead. |
| Story 1: running Vitest from `src/lib/model` left a cache folder in `src/`, so the "read-only" skill changed `git status` | Run tests only from the repo root with exactly `npx vitest run <files>`; no `cd`, no `PATH` prefix, no chained commands. Check `git status` before finishing. |
| Story 1: the actual command (`export PATH=… && cd … && npx vitest …`) didn't match `allowed-tools`, so it relied on auto mode | Same fix: the plain command matches `Bash(npx vitest run:*)`. Removed the unused `Bash(npm test:*)`. |
| Both runs ignored the 40-line limit, and story 1 pulled 69 lines of test output into context | Evidence capped at 15 words per row (file:line plus a test count); no test output in the report. |

## v1 (2026-12-06)
First version: [`versions/v1.md`](versions/v1.md). Finds the story, uses written criteria or derives
some, looks for code and tests, runs the tests, and rates each criterion Met / Partial / Missing.
