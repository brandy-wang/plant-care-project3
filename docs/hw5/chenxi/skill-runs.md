# /story-check: real runs and what they taught me

*By Chenxi Liu, HW5 (individual).*

The skill lives in [`.claude/skills/story-check/`](../../../.claude/skills/story-check/SKILL.md).
v1 is kept at [`versions/v1.md`](../../../.claude/skills/story-check/versions/v1.md); the changes are
in [`CHANGELOG.md`](../../../.claude/skills/story-check/CHANGELOG.md).

## v1, run 1: `/story-check 2` (2026-12-06, Chenxi's terminal session)

![/story-check 2 output](screenshots/v1-story-2.png)

**Result:** 4 met, 1 partial, 1 missing. It found no written acceptance criteria for story 2, so it
derived six, ran the 11 explain and sample-plant tests (all passed), and flagged that owners can't
correct a prediction yet.

**What went well:** it said plainly that the criteria were derived, cited real files, lines and test
names, and its next steps were useful (write numbered criteria for story 2; decide whether "correct
it" belongs to story 3).

**What went wrong:**
1. **Circular criteria.** AC1–AC4 were derived from the plan and the code ("Humidity reason quotes
   VPD and labels it sooner, later or typical"), not from what the story promises a user. Criteria
   copied from the implementation will always come out "Met", so they prove nothing.
2. **UI could never be "Met".** v1 requires a passing test, but the project's CLAUDE.md says UI is checked by
   running the app, with no snapshot tests. So the plant page (AC5) came out "Partial" even though it
   works, and the report could only suggest checking it by hand.
3. **Too long.** The 40-line limit was ignored: the report ran to about 60 lines.

## v1, run 2: `/story-check 1` (2026-12-06, same session)

![/story-check 1 tests](screenshots/v1-story-1-tests.png)
![/story-check 1 report](screenshots/v1-story-1-report.png)

**Result:** 5 met, 0 partial, 2 missing. It used the written AC1–AC5 (all met, 28 tests passed) and
added two derived criteria for the parts of the story an owner would actually use: no "add a plant"
form, and window direction doesn't feed the light estimate yet.

**What went well:** mixing written and derived criteria caught that "the model is done" is not
"the story is done". That's exactly what the skill is for.

**What went wrong:**
1. **The "read-only" skill wrote files into `src/`.** It ran
   `export PATH=~/.local/node/bin:$PATH && cd src/lib/model && npx vitest run …`. Running Vitest
   from inside `src/lib/model` created a cache folder at `src/lib/model/node_modules/.vite/`, which
   showed up as untracked in `git status` and could have been committed.
2. **The command didn't match the skill's `allowed-tools`.** `Bash(npx vitest run:*)` doesn't cover
   a command that starts with `export PATH=… && cd …`, so it ran only because auto mode approved it.
   The PATH prefix comes from CLAUDE.md, where it describes one person's machine.
3. **Too long again,** and the full test output (+69 lines) was pulled into context.

## v2, run 1: `/story-check 2` (2026-12-06, same session)

![/story-check 2 with v2](screenshots/v2-story-2.png)

**Result:** 4 met, 1 needs check, 0 partial, 1 missing, in a one-row-per-criterion table.

**What v2 fixed:**
- The derived criteria now describe what an owner gets ("Explains the light factor, with its
  number", "An owner can see this explanation in the app"), not how the code works.
- The plant page is **Needs check** instead of Partial, with exactly what to look at, and an offer to
  check it with Playwright if given the URL.
- It ran the plain `npx vitest run <files>` from the repo root, which matches `allowed-tools`.

**What it caught:** `git status` wasn't clean afterwards. A shell hook on Chenxi's machine (RTK,
which shortens command output) rewrote the Vitest call and saved a JSON report to `.vitest/`. The
skill reported this instead of deleting the folder, which is the read-only behaviour I wanted. It's
machine-specific, so the fix went into `.gitignore` (`/.vitest`) rather than the skill.

## v2, run 2: `/story-check 2` with the Playwright MCP (2026-12-06, new session)

Setup: [`mcp-setup.md`](mcp-setup.md). With `npm run dev` running, the prompt was
`/story-check 2 — the app is running at http://localhost:3000. Use the project's playwright MCP for
the UI check, and also check that /plants/nope shows a 404.`

![Playwright opens the app](screenshots/mcp-4-browser-home.png)
![report, part 1](screenshots/mcp-5-report-1.png)
![report, part 2](screenshots/mcp-5-report-2.png)
![report, part 3](screenshots/mcp-5-report-3.png)

**Result:** 6 met, 2 missing, 0 needs check. It used the project's `playwright` server (6 browser
calls) to open the home page, `/plants/pothos` and `/plants/nope`, and ran the same 11 logic tests
(all passed).

**What the MCP changed:**
- The criterion that was **Needs check** in v2 run 1 ("An owner can see this explanation in the app")
  is now **Met**, with what it saw on the page as evidence: "Water in 9–13 days", "DLI 5.0
  mol/m²/day — medium light", "298 mL ÷ 28 mL/day ≈ 10.7 days".
- `/plants/nope` returns HTTP 404 with "This page could not be found", checked in the browser.
- From the browser console it reported a Next.js dev warning: `await params` outside `<Suspense>`
  can stop the plant page from loading instantly. No unit test would show that.
- The derived criteria grew from 6 to 7 ("Only an owner sees this page"), which honestly comes out
  Missing because auth isn't wired yet.

**What went wrong:**
1. **`git status` changed again.** Playwright saves page snapshots and console logs to
   `.playwright-mcp/` in the repo. The skill reported it and didn't delete it, as it should. Fixed by
   adding `/.playwright-mcp` to `.gitignore`.
2. **Long report.** Claude Code showed the table as one block per criterion, which runs well past
   40 lines on screen. The content itself was short.
3. **A third kind of source.** The 404 check came from the prompt, so it labelled it "user request",
   a source the skill doesn't define. A v3 could allow extra checks from the prompt and label them.

## What v2 changes, and why
See [`CHANGELOG.md`](../../../.claude/skills/story-check/CHANGELOG.md).
