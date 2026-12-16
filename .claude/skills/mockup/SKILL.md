---
name: mockup
description: Draw one screen of the app as a static HTML mockup, open it in the browser with the Playwright MCP, and save a phone-sized screenshot, so the UI can be discussed and changed before any real code is written. Use when the user runs /mockup with a screen name or an issue number, or asks to sketch, mock up or prototype a screen.
argument-hint: "<screen name, e.g. home, or an issue number> [what to change]"
allowed-tools: Read, Grep, Glob, Edit(docs/mockups/**), Bash(gh issue view:*), Bash(python3 -m http.server:*), Bash(curl -s -o /dev/null -w:*), mcp__playwright__browser_navigate, mcp__playwright__browser_resize, mcp__playwright__browser_take_screenshot, mcp__playwright__browser_snapshot
---

# /mockup

Sketch the screen in **$ARGUMENTS** as a throwaway HTML mockup, show it in a real browser, and save a
screenshot. A mockup is for deciding how a screen should look and behave. It is never app code: it
lives only in `docs/mockups/` and nothing in `src/` imports it.

## Steps

1. **Work out the screen.**
   - If the argument is an issue number, read it with `gh issue view <n>`; the issue's question says
     what the screen must show.
   - Otherwise use the screen name (e.g. `home`, `add-plant`, `plant-info`, `sitter-today`).
   - Read `GLOSSARY.md` and use its terms in all on-screen text (e.g. "Water", "Repot", "Fertilize",
     "Plant sitter"; never a term it lists under *Avoid*). Read `docs/PRD.md` for the roles and stories.
   - If anything the screen needs is undecided and you can't tell from those files, ask the user one
     short question before drawing. Don't invent features.
2. **Use realistic data.** Take names and numbers from `src/lib/plants/sample-plants.ts` and the
   model in `src/lib/model/` (e.g. Golden pothos, "Water in 9–13 days"). Don't run code to get them;
   read them. If a number isn't available, write it in the mockup as an obvious placeholder like `[N]`.
3. **Write the mockup** to `docs/mockups/<screen>/v<N>.html`, where `N` is one more than the highest
   version already in that folder (start at `v1`). Never overwrite an earlier version: the versions
   are the record of how the design changed.
   - One self-contained file: plain HTML and inline CSS. No JavaScript, frameworks, web fonts, CDNs
     or images from the internet. Icons are emoji or inline SVG.
   - Phone first: design for a 390 px wide screen with `<meta name="viewport" ...>`.
   - Match the app's look: system sans-serif, near-black text on white, zinc greys, rounded cards.
   - Put a one-line HTML comment at the top saying which issue or request it is for.
4. **Serve and open it.** The Playwright MCP blocks `file://` pages, so serve the folder locally:
   - Check with `curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3100/`. If it doesn't
     answer 200, start `python3 -m http.server 3100 --bind 127.0.0.1 --directory docs/mockups` **in the
     background**, then check again.
   - Resize the browser to 390×844, and navigate to `http://127.0.0.1:3100/<screen>/v<N>.html`.
5. **Screenshot it** with `browser_take_screenshot`, full page, filename
   `docs/mockups/<screen>/v<N>.png`. Look at the screenshot yourself; if text overlaps, is cut off or is
   unreadable, fix the HTML as the same version and take the screenshot again.
6. **Report** in 10 lines or fewer: the file paths, what the screen shows, every assumption you made,
   and up to 3 questions for the user to react to. Then wait. Each round of feedback becomes the next
   version (`v<N+1>`), not an edit of the old one.

## Constraints

- Write only inside `docs/mockups/`. Never edit `src/`, tests, config or other docs, and never commit.
- No new dependencies and no tools beyond those listed above.
- The mockup shows the decision being made, not a finished design: keep it to one screen and its
  states that matter (e.g. an empty list, an overdue task).
- Don't stop the local server when you finish; the user may want to open the page too.
