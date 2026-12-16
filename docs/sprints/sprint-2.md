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
_To be written by Chenxi and Brandy at the freeze (19:00–20:00)._

### What went well

### What didn't

### What we'd change next time

---
_Planning section drafted by Claude Code from the plan on #17 and the milestone; edited by: ___._
