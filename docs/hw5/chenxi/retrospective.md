# HW5 retrospective: `/story-check` and the Playwright MCP

*By Chenxi Liu, HW5 (individual). I built the skill and set up the MCP in the Project 3 repo; this
is how they changed my workflow.*

Supporting evidence: [`skill-runs.md`](skill-runs.md) (all real runs, with screenshots),
[`CHANGELOG.md`](../../../.claude/skills/story-check/CHANGELOG.md) (v1 → v2), and
[`mcp-setup.md`](mcp-setup.md).

## How the skill changed my workflow

**Before.** When I wanted to know whether a user story was done, I asked Claude in the chat, worded
differently each time, so each answer had a different shape and depth, and there was no record of
the check afterwards. Nothing made Claude separate "tests pass" from "a user can actually do this".

**After.** `/story-check <n>` runs the same audit every time: find the story in `docs/PRD.md`, list
its criteria (written ones from `docs/features/`, derived ones from the story text, each labelled),
gather evidence, and rate each criterion Met / Partial / Missing / Needs check in one table.

**What got easier:**
- **It caught real gaps.** On story 1, all five written criteria were met and 28 tests passed, so
  the model was finished. But the two derived criteria showed the story wasn't: there's no form to
  add a plant, and window direction doesn't feed the light estimate yet. On story 2 it showed that
  an owner can see *why* a date was suggested but can't *correct* it, which the story also promises.
  Asking ad hoc never made that "model done ≠ story done" distinction clear.
- **Same format every time.** Each run gives one table with a source and evidence per criterion and
  up to three next steps. Runs can be compared (story 2 went from 4 Met / 1 Needs check in v2 run 1
  to 6 Met / 0 Needs check with the browser), and the report is short enough to paste into an issue
  or a PR.

**What v1 → v2 taught me.** v1 looked fine on paper and failed in real use. Its derived criteria were
copied from the code, so they could only come out Met. UI could never be Met, because the project's CLAUDE.md
checks pages by running the app, not with snapshot tests. And the "read-only" skill ran Vitest from a
subfolder and left a cache in `src/`. Each v2 rule comes from one of those failures. The biggest
lesson: a skill has to be run on real tasks to find out what it actually does, and the side effects
(files written, commands that don't match `allowed-tools`) show up only then.

**What's still not great.** Reports run long on screen because Claude Code shows the table as one
block per criterion. Machine-specific tools (a shell hook on my machine, the Playwright MCP) still
write files into the repo. The skill reports this honestly, but I fixed it in `.gitignore`, not in
the skill.

## What the MCP enabled

Without a browser, Claude could read code and run unit tests, but it couldn't see the app. Every
user-facing criterion ended up as "Needs check", and I had to open the page myself. With the
Playwright MCP, `/story-check` opened the app on `localhost:3000` and:

- marked the plant page **Met** from what was actually rendered ("Water in 9–13 days", the light,
  humidity and pot numbers, and "298 mL ÷ 28 mL/day ≈ 10.7 days");
- confirmed that `/plants/nope` returns a real 404 page;
- reported a Next.js warning from the browser console (`await params` outside `<Suspense>` can stop
  the page from loading instantly), which no test showed.

So the skill can now check the whole story end to end, from the model through the page a user sees.
The config is shared in `.mcp.json` with a pinned version, so anyone who clones the repo gets the same
server after approving it once.

## What I'd build next

- **Hooks.** A Stop hook that runs the tests and `git status` when Claude finishes, so a broken test
  or an unexpected file (like the `src/` cache or `.playwright-mcp/`) shows up right away instead of
  depending on each skill to check. A PreToolUse hook to block risky commands, for example writes to
  `.env` files. P3 needs at least two hooks, including a quality gate.
- **Sub-agents.** A security reviewer and a test writer in `.claude/agents/`. This also replaces the
  Agent SDK feature the project dropped (no API tokens) for P3's agent requirement.
- **More skills.** `/write-criteria` to turn a story into numbered, testable acceptance criteria in
  `docs/features/`. Story 2 has no written criteria, so every story 2 run had to derive them; this is
  the natural next step. Also a C.L.E.A.R. PR review skill for the project's writer/reviewer PRs.
- **E2E tests from story-check.** The browser checks the skill does by hand (the plant page, the
  404) should become committed Playwright E2E tests that run in CI, so they're checked on every PR,
  not only when someone runs the skill.
