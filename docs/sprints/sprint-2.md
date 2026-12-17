# Sprint 2: integrate and ship

**Dates:** Tue 2026-12-15 12:00 PST → 20:00 PST (dev complete). Freeze 19:00–20:00.
**Milestone:** [Sprint 2: integrate and ship](https://github.com/brandy-wang/plant-care-project3/milestone/2)
**Plan proposed on:** [#17](https://github.com/brandy-wang/plant-care-project3/issues/17#issuecomment-7726171293) (Brandy's sign-off: ___)

## Sprint goal
Merge both lanes, ship the sitter role, and have the production deploy and all 8 CI stages green by 20:00.

## Starting point
- Lane A (Chenxi) was done: PRs #38–#53, each with a C.L.E.A.R. review and red→green commits.
- Lane B (Brandy): #34 platform and #35 invite link carried over from Sprint 1.

## Scope
| Issue | What | Owner | Notes |
|---|---|---|---|
| — | Read the core code and merge lane A bottom-up, with merge commits | Chenxi | Keeps the red→green commits in history |
| #34 | Vercel, Neon, secrets, production deploy (carried over) | Brandy | Unblocks the E2E, AI review and Vercel CI stages |
| #35 | Invite link with expiry (carried over) | Brandy | TDD #3 |
| #36 | Sitter today view: only shared plants; Done / Soil still wet | Brandy | Mockups `share-invite`, `sitter-join`, `sitter-today` |
| — | Cross-review: each reviews the other's PRs with C.L.E.A.R. | Both | |
| — | Brandy runs `/mockup` or `/story-check` once | Brandy | Team usage evidence for skills |
| #33 | README with Mermaid diagram and setup | Chenxi | Done in #52, updated in #53 |
| #37 | Deliverables prep: video script, blog outline | Both | Recording and writing happen after 20:00 |

## Definition of Done for the sprint
- Production URL works, signed in as an owner and as a sitter.
- All 8 CI stages are green on `main`: lint, typecheck, unit/integration, E2E, `npm audit`, AI PR review,
  Vercel preview and production deploy.
- Coverage ≥ 70%. A security-reviewer pass over the sitter diff.

## Cut order (if behind at 17:00)
1. Accuracy page and Ask: hide them from navigation, keep the code.
2. Polish.

**Never cut:** the production deploy, green CI, E2E, both roles, the three TDD features.

## Risks
- Secrets and the deploy (#34) are on the critical path for three CI stages.
- The sitter view needs `main` merged into Brandy's branch first.

## Standups
Async comments on [#17](https://github.com/brandy-wang/plant-care-project3/issues/17), scheduled at 13:00, 15:30 and 18:00.

## Retrospective

### Chenxi
_Drafted at 18:30; update at the freeze._

**What went well**
- Lane A merged in under an hour: #20 and #38–#53, with 333 unit tests, typecheck, lint, build and E2E 5/5
  passing on `main`.
- The OpenRouter backup made Ask work while Gemini's free tier was overloaded.
- A rubric check before the freeze found gaps while there was still time to fix them: PR disclosures, sprint
  docs and standups.
- Mutation testing: Stryker scored 94.9% on the model, and coverage is 95.9%.

**What didn't**
- #39 and #40 were merged in the GitHub UI into their stacked base branches, not `main`. The code still reached
  `main` through #44, but their issues had to be closed by hand.
- GitHub reported false conflicts on #49 and #51 because the stacked branches had been merged into each other
  several times.
- E2E, the AI PR review and the Vercel deploys are still red in CI, waiting on secrets and the platform.
- Little cross-review: almost all review on lane A came from sub-agents, not from Brandy.
- Lane A was mostly AI-generated, which makes the commit balance between us lopsided.

**What I'd change next time**
- Set up the platform, secrets and deploy on night 0, before any feature work.
- Keep stacks shallow, or retarget each PR to `main` before merging it.
- Generate only as much code as one of us can review in a sitting, and review each other's PRs as they land.

### Brandy
_Drafted by Claude Code from the commit history, PRs and CI runs; Brandy to edit._

**What went well**
- The sitter role shipped: #35 invite link (#56) and #36 sitter today view (#57, landed on `main` by #59).
  The core logic was built test-first, red before green.
- Security held up. Tokens come from `crypto.randomBytes`, only their SHA-256 hash is stored, and sitters
  can only see shared plants between the share's dates. The security-reviewer found one medium issue in #35,
  fixed before merge, and none high or medium in #36.
- The browser test caught a bug the unit tests missed: a signed-out visitor was shown "joined", because a
  missing user id (`null`) matched an unclaimed invite's empty sitter (`null`).
- Once the secrets were in, CI went fully green on `main`: 380 unit and integration tests at 96% coverage,
  and 8 E2E tests, including owner shares → sitter marks Done.

**What didn't**
- My lane landed late. #35 and #36 were built and merged between about 22:40 and 23:30, after the 20:00
  dev-complete time.
- E2E failed in CI on my PRs, and on `main` too, until I added the Clerk and test-account secrets at 23:10.
  At first I thought it was my code.
- I stacked #57 on #56. It was merged into the #35 branch instead of `main`, so it needed #59 to land.
- Most review on my PRs came from sub-agents, not from Chenxi.

**What I'd change next time**
- Set up the platform and secrets on day 0, before any feature work.
- Keep PRs independent, or retarget a stacked PR to `main` before it's merged.
- Write the browser test alongside the first acceptance criterion, not at the end.

---
_Planning section and Chenxi's retro drafted by Claude Code from the plan on #17, the milestone and Chenxi's notes; edited by: ___._
