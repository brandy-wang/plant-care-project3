# Playwright MCP: setup and what it enables

*By Chenxi Liu, HW5 (individual).*

I connected the [Playwright MCP server](https://github.com/microsoft/playwright-mcp) so Claude Code
can open the app in a real browser, click through it, and read what's on the page. The config is
shared through the repo in [`.mcp.json`](../../../.mcp.json).

## How to reproduce

1. **Add the server (already done; it's in the repo).** From the repository root I ran:

   ```bash
   claude mcp add --scope project playwright -- npx @playwright/mcp@0.0.86
   ```

   `--scope project` writes the server to `.mcp.json` instead of your personal config, so everyone
   who clones the repo gets it. The version is pinned so everyone runs the same server.

   ![claude mcp add](screenshots/mcp-1-add.png)

2. **Approve it once, per person.** Start a **new** Claude Code session in the repo (quit and run
   `claude` again). It asks whether to use the MCP servers in `.mcp.json`; choose to use
   `playwright`. Claude Code asks because a project file can start programs on your machine. Your
   answer is saved in `.claude/settings.local.json`, which is gitignored.
   - `/clear` doesn't reload `.mcp.json`. If you added the server or skipped the prompt, restart
     Claude Code.

3. **Check that it's connected.** Run `/mcp`. `playwright` should show under *Project MCPs* as
   connected.

   ![/mcp shows playwright connected](screenshots/mcp-3-connected.png)

4. **Start the app** in a separate terminal:

   ```bash
   npm run dev
   ```

   It runs at <http://localhost:3000>.

   ![dev server running](screenshots/mcp-2-dev-server.png)

5. **Use it.** Give Claude the URL, e.g.
   `/story-check 2 — the app is running at http://localhost:3000`. Playwright opens its own Chrome
   window. Don't click in that window while Claude is using it.

## Snags I hit

- **Two Playwright servers.** If you also have the Playwright *plugin* installed, Claude Code shows
  two servers (`playwright` and `plugin:playwright:playwright`) with the same tools, and Claude may
  pick either. Disable the plugin one for this project in `/mcp` so everyone uses the pinned version
  from `.mcp.json`.
- **Browser missing.** If Playwright says no browser is installed, run the command its error message
  gives you (it installs Chrome or Chromium for Playwright).
- **Snapshot files.** Playwright saves page snapshots and console logs to `.playwright-mcp/` in the
  repo. That folder is gitignored so the files don't end up in a commit.

## What it enables

Before this, Claude could only read the code and run unit tests. The project's CLAUDE.md says pages are checked
by running the app, not by snapshot tests, so any user-facing criterion could only be marked
"needs a manual check". With the MCP, Claude checks the page itself:

- `/story-check` can mark UI criteria **Met** from what it saw on the page ("Water in 9–13 days" on
  `/plants/pothos`), instead of **Needs check**.
- It catches things unit tests can't, like a missing plant returning a real 404 page.
- It reads the browser console too. In my demo it reported a Next.js dev warning about
  `await params` outside `<Suspense>`, which no test showed.

The full demo run is in [`skill-runs.md`](skill-runs.md#v2-run-2-story-check-2-with-the-playwright-mcp-2026-12-06-new-session).
