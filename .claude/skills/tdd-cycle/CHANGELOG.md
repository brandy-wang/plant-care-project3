# /tdd-cycle changelog

Snapshots: [history/SKILL.v1.md](history/SKILL.v1.md) · [history/SKILL.v2.md](history/SKILL.v2.md) (= current `SKILL.md`).

## v2 (6 Dec 2026), after run 1 on story 3
Evidence: [docs/hw5/skill-run-1-story3.md](../../../docs/hw5/skill-run-1-story3.md).

| Change | Why (what happened in run 1) |
|---|---|
| **Approval gate** after the ACs + planned signatures | v1 went from ACs to a 4-file API change with no review. CLAUDE.md asks for planning for >2 files. |
| Red needs **≥ 1 failing assertion**; stub exports that throw | AC1's red was `Cannot find module`, with zero assertions run. |
| Reference values computed **unrounded** with `python3` | v1 was silent. Hand-rounding caused a false red in HW4 AC5. |
| **Property test** for every monotonic/bounds claim; warn that they can pass during red | v1 never mentioned fast-check. AC4's property passed vacuously during red. |
| `typecheck` at every green, not just at the end | AC3's red test called a 2-arg function with 3 args, which Vitest doesn't catch. |
| **Stryker** required for `src/lib/model/**` changes, survivors killed | v1 stopped at lint. Stryker then found 1 survivor (99.25 %). |
| Scope allows `docs/model-science.md` (new constants only) | v1's scope rule conflicted with CLAUDE.md's rule to cite every constant. |
| Barrel `index.ts` checklist item | Nearly forgot `export * from "./care-log"`. |
| Commit hashes recorded in the feature doc | v1's summary was free-form, so the evidence was hard to find for grading. |
| Description says when *not* to use it (UI, routes) | Stops it triggering on UI requests. |

## v1 (6 Dec 2026)
First version: read context → ACs → red/green/refactor per AC → test/typecheck/lint.
