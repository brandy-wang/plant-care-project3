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
Async comments on [#17](https://github.com/brandy-wang/plant-care-project3/issues/17), scheduled at 08:00, 10:30 and 13:00. Chenxi's three (kickoff, 08:00, 10:30) were posted late, on 2026-12-15.

## Retrospective

### Chenxi

**What went well**
- Initial planning paid off. The planning map (#3), five research tickets and issues with acceptance criteria
  were done before any code, so the overnight build had clear specs to work from.
- The `/mockup` skill (#20) gave us all 9 screens early. Splitting the work and building each screen was much
  faster with a picture to match.
- The reviewer sub-agents caught real bugs: calibration didn't converge, "soil still wet" could pull the date
  sooner, a double-tapped Done logged twice, and impossible dates crashed the DB. Each was fixed test-first.
- #25 and #26 were built in parallel worktrees without stepping on each other.

**What didn't**
- Two TDD slips in #43: one red test had a wrong expected value (`628e69b`, fixed in `616144b`), and one
  property test only started running after the green commit (`46cb2a5`, `bcba2a7`, `edeae30`). They stay in
  the history as they happened.
- Gemini's free tier returned 503 all morning, so the AI feature couldn't be shown working until the
  OpenRouter backup (#53).
- Brandy was blocked on the Clerk keys, which I should have handed over Monday night.
- One overnight push produced 16 stacked PRs, more than one morning of human review.
- Standups weren't posted on schedule.

**What I'll change in Sprint 2**
- Unblock Brandy first: keys, then the deploy.
- Read the core code before merging, and merge bottom-up.
- Post standups on time.

### Brandy
_Drafted by Claude Code from the commit history, issues and CI runs; Brandy to edit._

**What went well**
- The planning work paid off for my lane too. #35 had acceptance criteria and the `share-invite` and
  `sitter-join` mockups before I started, so I knew what to build.
- The repo's Claude Code setup (CLAUDE.md rules, hooks, sub-agents) worked for my lane without changes.

**What didn't**
- Neither of my issues finished in Sprint 1. #34 (platform) and #35 (invite link) both carried over.
- I was blocked on the Clerk keys, so the deploy and the CI secrets weren't set up, and E2E stayed red in CI.
- I didn't post standups on schedule.

**What I'll change in Sprint 2**
- Get the keys, secrets and deploy done first, since three CI stages depend on them.
- Build #35 test-first, then #36 on top of it.
- Post standups on #17.

---
_Planning section and Chenxi's retro drafted by Claude Code from the plan on #17, the milestone and Chenxi's notes; edited by: ___._
