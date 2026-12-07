# HW5 retrospective: custom skill + MCP

> Edit the wording into your own voice before submitting.

## 1. How did the custom skill change my workflow?
Before HW5, my TDD process lived in CLAUDE.md as rules: red, green and refactor commits, unrounded
reference values, property tests, and Stryker after model changes. Claude followed most of them most of the
time, but every session I re-explained the order of steps and checked by hand that nothing was skipped.
`/tdd-cycle` turns those rules into a procedure. One command takes a story number and produces a feature doc,
a red/green/refactor commit history per acceptance criterion, and a mutation score.

Writing the skill showed me that **rules and procedures fail differently**. v1 was a faithful summary of
CLAUDE.md, and run 1 (story 3) still exposed five gaps:
- Its "red" for AC1 was `Cannot find module`, so no assertion ever ran.
- A property test passed before the code existed.
- Its own scope rule contradicted CLAUDE.md's rule to cite constants in `model-science.md`.
- Typecheck ran only at the end.
- It never ran Stryker. When I ran it afterwards there was a surviving mutant, so v1 would have merged a
  test gap.

None of these were visible until the skill ran on a real story.

v2 fixed each one: a stub so red means a failing assertion, typecheck at every green, Stryker in the finish
phase. It also added an **approval gate** after the acceptance criteria. Run 2 (story 7) showed the payoff:
- **The gate let me review the API before any code**, where v1 had gone straight into a 4-file change.
- **The "compute expected values unrounded" step caught a wrong test value** (a hand guess of 3 where the
  answer was 7/3) before it was committed. That's the same kind of error that cost a cycle in HW4.
- **Stryker found that no test covered a tie** between the model and the fixed schedule.

**Tasks that became easier:** starting a new logic story (one command instead of a long prompt); trusting that
"done" means typecheck, lint and mutation testing passed; grading evidence, since every AC row now lists its
commit hashes; and keeping sessions short, because the procedure no longer has to be re-explained in context.

**What didn't get easier:** the skill can't make design decisions. For example, whether a "still wet" check
should cap the correction or only nudge it was still my call at the gate.

## 2. What did MCP integration enable that wasn't possible before?
Until now, Claude's view of the app stopped at Vitest in a node environment. The UI rule in CLAUDE.md,
"UI is checked by running the app", meant *I* checked it. With the Playwright MCP, Claude can open the running
Next.js app, read the rendered page through its accessibility tree, click through each plant, take screenshots
and read the browser console.

In the demo ([result](mcp-demo-run1/mcp-demo-result.md), [full session log](mcp-demo-run1/mcp-demo-session.jsonl)), a headless Claude Code
session made 18 tool calls: `browser_navigate`, `browser_snapshot`, `browser_take_screenshot` and
`browser_console_messages`, across the home page and three plant pages. It confirmed that **all three ranges matched
the model** (pothos 9–13, calathea 10–14, snake plant 9–13 days) on both the list and the detail page, and that each
WhyCard shows humidity, light and pot reasons with their numbers.

**It also found a bug that 78 unit tests and Stryker at 100 % couldn't.** Every `/plants/[id]` page logs a Next.js
error: *Route "/plants/[id]": Next.js encountered URL data during prerendering*. `PlantPage` reads `params` outside
a `<Suspense>` boundary, which Next 16's Cache Components flags. The page still renders correctly, which is
why I never noticed it when checking by hand. The only visible sign is a small "1 Insight" badge in the dev
overlay. This is exactly the class of problem the MCP exists for: it lives in the framework at render time, not in
any function I can unit-test.

I then fixed it the way the bundled Next 16 docs recommend: a static shell with the `params`-reading part streamed
inside `<Suspense>`, and a skeleton fallback with no numbers. I re-ran the same demo as a regression check
([run 2](mcp-demo-run2/mcp-demo-result.md)): same ranges, **zero console errors**. The MCP turned "check the UI by
hand" into a repeatable find → fix → verify loop.

This matters for my project specifically: the core promise is *"never a number without its why"*, and that's a
property of the rendered page, not of any single function. Unit tests can prove `explainWatering` returns reasons.
Only a browser can prove the user sees them next to the right number.

**Setup friction (and what it taught me):**
- The `claude` CLI wasn't on PATH, because the desktop app keeps its own copy. I used the bundled binary to run
  `claude mcp add --scope project`.
- The project sandbox blocks local ports and `curl`, so Claude couldn't start or check the dev server itself. The
  demo script runs outside it.
- Project `.mcp.json` servers need explicit approval, and mine ended up **rejected** in settings after
  onboarding. That's a good safety default for cloned repos, but it means the config alone isn't enough. A
  headless `claude -p --mcp-config` run, or re-approving in `/mcp`, is needed.
- Once approved, the server still failed: `npx isn't installed, or isn't on your PATH`. My Node lives in
  `~/.local/node/bin`, and Claude Code launches MCP servers with the PATH of the shell it started from. Adding
  that folder to `~/.zshrc` and restarting Claude fixed it. Reconnecting in the old session never would have.
- The first headless run failed with `Not logged in`, and the CLI sign-in had to be done by hand.
- The session saved screenshots by bare filename, so they landed in the repo root instead of the MCP's
  `--output-dir`. I fixed the script to collect them.

## 3. What would I build next?
- **A `PostToolUse` hook** that runs `npx vitest related <file> --run` after every edit in `src/lib/**`.
  The skill makes Claude *run* tests at the right moments, and a hook would make it impossible not to.
- **Widen Stryker to all of `src/lib/**`.** In run 2 I had to pass `--mutate` by hand to cover `accuracy.ts`.
- **A `/check-ui` skill** that wraps the Playwright demo prompt: start from the plant list, check every
  range against the model, screenshot, report a pass/fail table. Run it after any change in `src/app/**`.
- **A reviewer sub-agent** for the approval gate. It would read the proposed ACs against `docs/PRD.md` and
  `model-science.md` and flag criteria that aren't testable or contradict the science, before I read them.
- **A Postgres MCP** once `src/lib/db/` exists, so the accuracy page (story 7) can be checked against real
  care-log rows.
