# Part 2: Playwright MCP (browser testing)

## Why Playwright
CLAUDE.md says *"UI is checked by running the app; no snapshot tests."* Before this, "checking the UI" meant
the owner opening a browser by hand, because Claude Code could only run unit tests. The Playwright MCP server
([`@playwright/mcp`](https://github.com/microsoft/playwright-mcp), by Microsoft) gives Claude browser tools:
`browser_navigate`, `browser_snapshot` (accessibility tree), `browser_click`, `browser_take_screenshot`,
`browser_console_messages` and others. Claude can then load the real Next.js app, read what the page actually
says, and compare it with what the model computes.

## Setup (how to reproduce)
Prerequisites: Node 22 at `~/.local/node/bin` (see CLAUDE.md) and Google Chrome, which the server drives by
default. If Chrome isn't installed, add `--browser chromium` to the server args and run
`npx playwright install chromium` once.

1. Install the Claude Code CLI (it wasn't on this machine; the desktop app has its own copy):
   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   ```
2. From the repo root, add the server at **project scope**, so it's committed in `.mcp.json` and teammates
   get it too:
   ```bash
   export PATH=~/.local/node/bin:$PATH
   claude mcp add --scope project playwright -- npx @playwright/mcp@latest
   ```
   This writes `.mcp.json`:
   ```json
   {
     "mcpServers": {
       "playwright": { "type": "stdio", "command": "npx", "args": ["@playwright/mcp@latest"], "env": {} }
     }
   }
   ```
3. Check it: `claude mcp list` should show `playwright: npx @playwright/mcp@latest - ✓ Connected`.
4. Start a **new** Claude Code session in the repo (`claude` in a terminal, or a new desktop session on this
   folder). Approve the project MCP server when asked. `/mcp` should list `playwright` with its tools.
5. Start the app in another terminal: `export PATH=~/.local/node/bin:$PATH && npm run dev`.

## Demo workflow: check every plant's range and "why" against the model
Prompt used in the new session:

> Use the Playwright MCP. Open http://localhost:3000. For every plant on the home page: read the range shown,
> open its page, read the WhyCard, and take a screenshot to `docs/hw5/screenshots/<id>.png`. Compare each
> range with `predictWatering` for that plant in `src/lib/plants/sample-plants.ts` (compute it with a vitest
> one-off or by reading the tests, don't do the maths yourself). Check the browser console for errors. Report a
> table: plant, range on the page, range from the model, why-reasons shown, console errors, pass/fail.

Expected model ranges (from `predictWatering`, unrounded `python3` check):

| Plant | Expected range |
|---|---|
| Golden pothos | 9–13 days |
| Calathea orbifolia | 10–14 days |
| Snake plant | 9–13 days |

### Result
📸 *To fill in after running the demo:* paste the session's result table here, and commit the screenshots in
`docs/hw5/screenshots/`. Add a screenshot of `/mcp` showing the server connected.

## What this enables
- **End-to-end checks of the "never a number without its why" rule**: Claude can see that the page shows a
  range *and* reasons, not just that `explainWatering` returns them in a unit test.
- **Model ↔ UI consistency**: a component that recomputes or rounds a number differently from the model would
  be caught. CLAUDE.md forbids model maths in components, and this checks that rule in the running app.
- **Console and hydration errors** (Next 16 + Cache Components) that unit tests in a node environment can't see.
- **Screenshots as evidence** for HW write-ups without manual capture.

## Limits
- Needs `npm run dev` running. The MCP doesn't start the app.
- The project's sandbox blocks local port binding (Stryker hit `EPERM listen` in skill run 2), so the dev
  server may need to run in your own terminal rather than inside a Claude-run command.
- `@latest` isn't pinned. For a reproducible course submission, pin a version after the demo works
  (`npx @playwright/mcp@<version>`).
