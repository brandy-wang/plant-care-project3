# Sprint 1: build

**Dates:** Mon 2026-12-14 22:40 PST → Tue 2026-12-15 12:00 PST
**Milestone:** [Sprint 1: build](https://github.com/brandy-wang/plant-care-project3/milestone/1)
**Plan proposed on:** [#17](https://github.com/brandy-wang/plant-care-project3/issues/17#issuecomment-7726171293) (Brandy's sign-off: ___)

## Sprint goal
Build every owner flow and the platform underneath it, so that Sprint 2 is only integration, the sitter
role and shipping.

## Lanes
Split so that worktrees and PRs don't collide.
- **Lane A, Chenxi:** owner flows, the Claude Code setup, and CI. Built overnight as stacked PRs.
- **Lane B, Brandy:** the platform (Vercel, Neon, secrets, deploys), then the sitter invite link.

## Scope
| Issue | What | Owner | TDD | Notes |
|---|---|---|---|---|
| #21 | Dev tooling: deps, Prettier, pre-commit secrets check, hooks, sub-agents | Chenxi | | Security gate: secretlint pre-commit |
| #22 | CI/CD: 8 stages in GitHub Actions | Chenxi | | Vercel stages need #34 |
| #23 | Data layer: Drizzle schema, Neon / PGlite, owner-scoped queries | Chenxi | ✅ | |
| #24 | Auth: Clerk, protected routes, owner-only data | Chenxi | | OWASP A01 |
| #25 | Species list, care categories, window light | Chenxi | ✅ TDD #1 | Parallel worktree with #26 |
| #26 | Care schedule and calibration from logs | Chenxi | ✅ TDD #2 | Parallel worktree with #25; fast-check |
| #27 | Add plant with a live watering preview | Chenxi | | |
| #28 | Home: task banner, one-tap Done, plant cards | Chenxi | | |
| #29 | Plant info, "why", log care, edit, delete | Chenxi | | |
| #30 | E2E owner flow (Playwright) | Chenxi | | |
| #31 | Gemini explainer and Ask (nice-to-have) | Chenxi | ✅ | Built-in fallback when there's no key |
| #32 | Accuracy page (nice-to-have) | Chenxi | ✅ | |
| #34 | Platform: Vercel, Neon, secrets, production deploy | Brandy | | Brandy's accounts; critical path |
| #35 | Invite link with expiry | Brandy | ✅ TDD #3 | |

## Decisions
- **Auth: Clerk.** It's named in the assignment, so no extra approval is needed.
- **Brandy owns Vercel and Neon.** The repo is hers.
- **Every PR:** a C.L.E.A.R. review and an AI disclosure. The Definition of Done is in `CLAUDE.md`.

## Risks
- The deploy and the CI secrets depend on Brandy's accounts (#34). If they land late, E2E, the AI review
  and the Vercel stages stay red.
- Gemini's free tier may be overloaded. The app falls back to the built-in explanation.

## Changes during the sprint
- **#53, an OpenRouter backup for Ask (part of #31), added Tue 08:00.** Gemini's free tier returned 503
  all morning; a smoke test showed a free OpenRouter model answering correctly.

## Standups
Async comments on [#17](https://github.com/brandy-wang/plant-care-project3/issues/17), scheduled at 08:00, 10:30 and 13:00.

## Retrospective
_To be written by Chenxi and Brandy._

### What went well

### What didn't

### What we'll change in Sprint 2

---
_Planning section drafted by Claude Code from the plan on #17 and the milestone; edited by: ___._
