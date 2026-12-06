# Plant Care (P3): watering predictions that show their working

Predicts when each houseplant needs water from room humidity (VPD), light (DLI), pot and soil, using published
plant science, and always explains **why**, with the numbers, as a range. See [docs/PRD.md](docs/PRD.md).

```bash
export PATH=~/.local/node/bin:$PATH   # local Node 22 (see CLAUDE.md)
npm install
npm test            # 78 example + property tests
npm run mutate      # Stryker mutation testing (model)
npm run dev         # http://localhost:3000 → /plants/pothos
```

## HW5: where to find each deliverable

| Rubric item | Evidence |
|---|---|
| **Part 1: custom skill `/tdd-cycle`** | Skill: [.claude/skills/tdd-cycle/SKILL.md](.claude/skills/tdd-cycle/SKILL.md) (v2, with `name`/`description` metadata) · snapshots [v1](.claude/skills/tdd-cycle/history/SKILL.v1.md) → [v2](.claude/skills/tdd-cycle/history/SKILL.v2.md) · what changed and why: [CHANGELOG.md](.claude/skills/tdd-cycle/CHANGELOG.md) |
| ↳ real task 1 (v1) | Story 3, care-log adaptation: [session log](docs/hw5/skill-run-1-story3.md) · [ACs](docs/features/care-log-adaptation.md) · commits `f9a9922`…`0d860b9` |
| ↳ real task 2 (v2) | Story 7, prediction accuracy: [session log](docs/hw5/skill-run-2-story7.md) · [ACs + commit hashes](docs/features/prediction-accuracy.md) · commits `2bc0a1d`…`062718e` |
| **Part 2: Playwright MCP** | Setup, demo and what it enables: [docs/hw5/mcp-playwright.md](docs/hw5/mcp-playwright.md) · config [.mcp.json](.mcp.json) (added with `claude mcp add --scope project`) · demo: [scripts/hw5-mcp-demo.sh](scripts/hw5-mcp-demo.sh) → [run 1 result](docs/hw5/mcp-demo-run1/mcp-demo-result.md) (found a Next.js `params`-outside-`<Suspense>` error) → fix → [run 2 result](docs/hw5/mcp-demo-run2/mcp-demo-result.md) (0 errors); session logs and screenshots in each run folder |
| **Part 3: retrospective** | [docs/hw5/retrospective.md](docs/hw5/retrospective.md) |

## HW4: where to find each deliverable

| Rubric item | Evidence |
|---|---|
| **Part 1: CLAUDE.md & setup** | [CLAUDE.md](CLAUDE.md) (stack, architecture decisions, conventions, testing strategy, do's/don'ts, `@docs/PRD.md` / `@docs/model-science.md` / `@AGENTS.md` imports) · permissions in [.claude/settings.json](.claude/settings.json) · `/init` output and two iterations in [docs/claude-md-history/](docs/claude-md-history/README.md) · context strategy in CLAUDE.md §Context management and [session log §5](docs/session-log.md) |
| **Part 2: Explore→Plan→Implement→Commit** | Story 2 ("why this date"): explore notes [docs/features/why-explanation.md](docs/features/why-explanation.md) (`4d158e7`) → approved plan [docs/plans/why-explanation-plan.md](docs/plans/why-explanation-plan.md) (`a2b5236`) → implement commits `f26944c`…`8eeb78e` |
| **Part 3: TDD** | Story 1 model: acceptance criteria in [docs/features/watering-prediction.md](docs/features/watering-prediction.md); `test(...): red` / `feat(...): green` / `refactor(...)` commits `875a420`…`b620c8f`; Stryker 100 % |
| **Part 4: Reflection & log** | [docs/reflection.md](docs/reflection.md) · [docs/session-log.md](docs/session-log.md) |

`git log --oneline --reverse` shows the full workflow.
