# Part 2: Playwright MCP (browser testing)

## Why Playwright
CLAUDE.md says *"UI is checked by running the app; no snapshot tests."* Before this, "checking the UI" meant
the owner opening a browser by hand, because Claude Code could only run unit tests. The Playwright MCP server
([`@playwright/mcp`](https://github.com/microsoft/playwright-mcp), by Microsoft) gives Claude browser tools:
`browser_navigate`, `browser_snapshot` (accessibility tree), `browser_click`, `browser_take_screenshot`,
`browser_console_messages` and others. Claude can then load the real Next.js app, read what the page actually
says, and compare it with what the model computes.

## Setup (how to reproduce)
Prerequisites: Node 22 at `~/.local/node/bin` (see CLAUDE.md), **on your shell's PATH**, and Google Chrome, which the server drives by
default. If Chrome isn't installed, add `--browser chromium` to the server args and run
`npx playwright install chromium` once.

1. Get the Claude Code CLI. It wasn't on PATH here, so the server was added with the copy the desktop app
   ships (`~/Library/Application Support/Claude/claude-code/2.1.335/…/claude.app/Contents/MacOS/claude`).
   For a normal install:
   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```
2. From the repo root, add the server at **project scope**, so it's committed in `.mcp.json` and teammates
   get it too:
   ```bash
   export PATH=~/.local/node/bin:$PATH
   claude mcp add --scope project playwright -- npx @playwright/mcp@latest
   ```
   Output: `Added stdio MCP server playwright with command: npx @playwright/mcp@latest to project config`.
   This wrote the committed [`.mcp.json`](../../.mcp.json) (commit `01a72f6`):
   ```json
   {
     "mcpServers": {
       "playwright": { "type": "stdio", "command": "npx", "args": ["@playwright/mcp@latest"], "env": {} }
     }
   }
   ```
3. Check it: `claude mcp list` or `claude mcp get playwright`. Straight after adding, this printed
   `playwright: npx @playwright/mcp@latest - ⏸ Pending approval (run \`claude\` to approve)`. Project-scope
   servers from a cloned repo don't run until you approve them, which is a useful safety default.
4. Run `claude` in the repo once: sign in with `/login` if asked, approve the `playwright` server, and check
   `/mcp` lists it as connected with its `browser_*` tools. If you decline the prompt by mistake,
   `claude mcp get playwright` shows `✘ Rejected (see disabledMcpjsonServers in settings)`, which happened here. Re-enable
   it: rejected servers are hidden from `/mcp`, so run `claude mcp reset-project-choices`, restart `claude` and approve.
   **Gotcha hit here:** after approving, `/mcp` showed `✘ failed · npx isn't installed, or isn't on your PATH`, and the
   log said `Connection failed (ENOENT): Executable not found in $PATH: "npx"`. This machine has no system Node, and
   Claude Code starts the MCP server with the PATH of the shell that launched it. Clicking **Reconnect** in the same
   session retries with that same PATH, so it keeps failing. Fix it once, then **start a new terminal and a new Claude
   session**:
   ```bash
   echo 'export PATH="$HOME/.local/node/bin:$PATH"' >> ~/.zshrc
   ```
   After that, `/mcp` showed `Project MCPs (…/plant-care-p3/.mcp.json) ✔ playwright 25 tools`.
   Screenshot: [mcp-connected.png](mcp-connected.png).
5. Start the app in another terminal: `export PATH=~/.local/node/bin:$PATH && npm run dev`.

## Demo workflow: check every plant's range and "why" against the model
**One command:** `./scripts/hw5-mcp-demo.sh` (needs step 4's sign-in). It starts the dev server if needed and runs a
headless Claude Code session (`claude -p`) with the Playwright MCP. That session may use only `mcp__playwright__*`
and read-only file tools. The script saves:
- the full session log: `docs/hw5/mcp-demo-session.jsonl` (every MCP tool call and result)
- the final report: `docs/hw5/mcp-demo-result.md`
- screenshots: `docs/hw5/screenshots/{home,pothos,calathea,snake-plant}.png`

The script passes the same server as `.mcp.json` plus `--headless --output-dir docs/hw5/screenshots`, so screenshots
land in the repo. Each run's outputs were then moved into their own folder: `docs/hw5/mcp-demo-run1/` (found the
bug) and `docs/hw5/mcp-demo-run2/` (after the fix). You can also paste the prompt below into an interactive session.

Prompt:

> Use the Playwright MCP. Open http://localhost:3000. For every plant on the home page: read the watering range
> shown, open its page, read the WhyCard (range and the reasons), and take a full-page screenshot named
> <plant-id>.png (also one of the home page named home.png). Check the browser console for errors on each page.
> Compare each range on the page with the expected model ranges in the table in docs/hw5/mcp-playwright.md
> (section "Expected model ranges"). Do not edit any files. Finish with a markdown table: plant, range on home
> page, range on plant page, why-reasons shown (short), console errors, pass/fail; then one line on anything that
> looks wrong.

Expected model ranges (from `predictWatering`, unrounded `python3` check):

| Plant | Expected range |
|---|---|
| Golden pothos | 9–13 days |
| Calathea orbifolia | 10–14 days |
| Snake plant | 9–13 days |

### Result, run 1: found a bug
Run on 6 Dec 2026 with `./scripts/hw5-mcp-demo.sh`: 19 turns, 18 tool calls
(`browser_navigate`, `browser_snapshot`, `browser_take_screenshot`, `browser_console_messages`, plus `Grep` to read
the expected-ranges table). Full report: [mcp-demo-run1/mcp-demo-result.md](mcp-demo-run1/mcp-demo-result.md). Raw session:
[mcp-demo-run1/mcp-demo-session.jsonl](mcp-demo-run1/mcp-demo-session.jsonl).

| Plant | Home page | Plant page | Expected | Console | |
|---|---|---|---|---|---|
| Golden pothos | 9–13 days | 9–13 days | 9–13 | 1 Next.js error | range ✅ |
| Calathea orbifolia | 10–14 days | 10–14 days | 10–14 | 1 Next.js error | range ✅ |
| Snake plant | 9–13 days | 9–13 days | 9–13 | 1 Next.js error | range ✅ |
| Home page | n/a | n/a | n/a | 0 errors | ✅ |

**Bug found:** every `/plants/[id]` page logs `Route "/plants/[id]": Next.js encountered URL data during
prerendering or a navigation`, because `PlantPage` reads `params` outside `<Suspense>` (Next 16 Cache Components).
No unit test could see it, and the page looks fine by eye except for the dev overlay's "1 Insight" badge. Evidence:
`docs/hw5/mcp-demo-run1/screenshots/console-*.log`.

Screenshots: [home](mcp-demo-run1/screenshots/home.png) · [pothos](mcp-demo-run1/screenshots/pothos.png) ·
[calathea](mcp-demo-run1/screenshots/calathea.png) · [snake plant](mcp-demo-run1/screenshots/snake-plant.png). Page
snapshots (accessibility trees the MCP read): `mcp-demo-run1/screenshots/page-*.yml`.

### Fix, then run 2 as a regression check
Following the bundled Next 16 docs (`guides/instant-navigation.md`, the "stream" fix for `instant-shell-url-data`),
`src/app/plants/[id]/page.tsx` now renders the back link as a static shell and moves everything that reads
`params` into a `PlantDetails` component inside `<Suspense>`. The fallback is a skeleton with no numbers, so the
"never a number without its why" rule holds while loading. The other option, `export const instant = false`, only
opts the route out of the check, so I didn't use it. `npm run build` still prerenders `/plants/pothos`, `/calathea`
and `/snake-plant` as static.

Re-running `./scripts/hw5-mcp-demo.sh` gave the same ranges for all three plants and **0 console errors on every
page** (all four `console-*.log` files have no `[ERROR]` lines). Report:
[mcp-demo-run2/mcp-demo-result.md](mcp-demo-run2/mcp-demo-result.md) · session:
[mcp-demo-run2/mcp-demo-session.jsonl](mcp-demo-run2/mcp-demo-session.jsonl) · screenshots:
[pothos](mcp-demo-run2/screenshots/pothos.png) and the rest in `mcp-demo-run2/screenshots/`.

That's a complete find → fix → verify loop driven through the MCP.

Interactive check: [mcp-connected.png](mcp-connected.png) shows `/mcp` with `✔ playwright · 25 tools`.

## What this enables
- **End-to-end checks of the "never a number without its why" rule**: Claude can see that the page shows a
  range *and* reasons, not just that `explainWatering` returns them in a unit test.
- **Model ↔ UI consistency**: a component that recomputes or rounds a number differently from the model would
  be caught. CLAUDE.md forbids model maths in components, and this checks that rule in the running app.
- **Console and hydration errors** (Next 16 + Cache Components) that unit tests in a node environment can't see.
- **Screenshots as evidence** for HW write-ups without manual capture.

## Limits
- Needs `npm run dev` running. The MCP doesn't start the app (the demo script does).
- The project's sandbox blocks local port binding (Stryker hit `EPERM listen` in skill run 2), so Claude can't
  start the dev server inside the sandbox. `curl` is also on the deny list, so Claude can't check pages without
  a browser tool. That's exactly the gap the MCP fills.
- A headless `claude -p` run needs a signed-in CLI. The first attempt here failed with
  `Not logged in · Please run /login`.
- `@latest` isn't pinned. For a reproducible course submission, pin a version after the demo works
  (`npx @playwright/mcp@<version>`).
