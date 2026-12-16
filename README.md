# Plantcast: watering predictions that show their working

Plantcast predicts when each houseplant needs water from room humidity (VPD), light (DLI), pot and soil, using
published plant science. It always gives a **range** and explains **why**, with the numbers. Your care log tunes
the prediction, and an accuracy page checks it against a fixed "every 7 days" rule. See [docs/PRD.md](docs/PRD.md).

**Production:** https://plant-care-project3.vercel.app · CS 6983 Project 3 · Chenxi Liu and Jianing (Brandy) Wang

## What it does

| Role | Can do |
|---|---|
| **Owner** (signed in) | Add plants (species, window direction and distance, pot, soil, optional phone lux reading); see today's care tasks; open a plant for next care and "Why N–M days?"; log watering, "soil still wet", fertilizing and repotting on any date; ask an AI (OpenRouter, then Gemini) about a plant; see prediction accuracy; edit and delete plants; invite a plant sitter. |
| **Sitter** (invited) | See and log care for the shared plants during the sitting dates only (#35, #36: in progress). |
| **Anyone** | The landing page and three sample plants at `/examples/pothos`, `/examples/calathea`, `/examples/snake-plant`. |

| Home | Add plant | Plant info | Ask | Accuracy |
|---|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Add plant](docs/screenshots/add-plant.png) | ![Plant info](docs/screenshots/plant.png) | ![Ask](docs/screenshots/ask.png) | ![Accuracy](docs/screenshots/accuracy.png) |

## Architecture

```mermaid
flowchart LR
  user([Owner / sitter<br/>browser]) --> proxy[src/proxy.ts<br/>Clerk middleware]
  proxy --> app[Next.js 16 App Router<br/>server components + server actions]
  app --> clerk[(Clerk<br/>auth)]
  app --> plants[src/lib/plants<br/>status, forms, care]
  plants --> model[src/lib/model<br/>VPD, DLI, pot budget<br/>predictWatering]
  plants --> sched[src/lib/schedule<br/>calibration, due tasks]
  plants --> catalog[src/lib/catalog<br/>30 species, 6 categories]
  app --> acc[src/lib/accuracy]
  app --> api["/api/plants/ask"] --> ai[src/lib/ai<br/>context, tools, fallback]
  ai -- question + plant numbers --> openrouter[(OpenRouter<br/>free model)]
  ai -. if OpenRouter fails .-> gemini[(Google Gemini<br/>backup)]
  ai -. tool calls .-> model
  app --> db[src/lib/db<br/>Drizzle]
  db --> neon[(Neon Postgres<br/>production)]
  db --> pglite[(PGlite<br/>local + tests)]
  gh[GitHub PR] --> ci[GitHub Actions<br/>lint · typecheck · tests 70% · audit<br/>build · E2E · Gitleaks · CodeQL · Claude review]
  ci --> vercel[Vercel<br/>preview + production]
```

- **The model is pure TypeScript** (`src/lib/model`, `src/lib/schedule`, `src/lib/accuracy`): no I/O, tested with
  examples, property tests (fast-check) and mutation testing (Stryker).
- **Every data access is owner-scoped**: the user id comes from the Clerk session on the server, never from the
  client. Form input is validated with zod in server actions (OWASP A01/A03).
- **The AI is optional.** It explains with tool calls that run our own model, so its numbers are Plantcast's. A
  free OpenRouter model (`meta/muse-ember-1.1:free`) answers first; if it fails, Gemini gets the same request and
  tools. (Gemini was first until its free tier kept returning 503.) The whole answer gets 30 s: OpenRouter at most
  20 s, Gemini the rest. With no key, a timeout or an error, the app shows the built-in explanation. The providers
  get the question and the plant's numbers, never the user's name, email or the plant's nickname.

## Run it locally

Needs Node 22. Without `DATABASE_URL` the app uses a file-backed PGlite database in `.pglite/` (no setup).

```bash
npm install
cp .env.example .env.local   # add your Clerk development keys; the AI keys are optional
npm run dev                  # http://localhost:3000
```

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | sign-in (Clerk development instance) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up` | in-app sign-in pages |
| `DATABASE_URL` | Neon in production (unset locally: PGlite) |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | "Ask about this plant", first choice (optional; model defaults to `meta/muse-ember-1.1:free` and must support tools and structured outputs) |
| `GEMINI_API_KEY` | backup when OpenRouter fails (optional; with neither key, the built-in explanation) |
| `E2E_OWNER_EMAIL` | the signed-in E2E test (a Clerk `+clerk_test` user) |

## Tests and checks

```bash
npm test               # Vitest: unit, property and PGlite integration tests
npm run coverage       # fails under 70% for src/lib
npm run mutate         # Stryker mutation testing
npm run e2e            # Playwright against a production build (in-memory PGlite, no AI calls)
npm run typecheck && npm run lint && npm run format:check
npm run secrets        # secretlint (also runs on every commit via husky)
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, typecheck, tests with coverage, `npm audit`,
build, E2E and Gitleaks on every PR. CodeQL and a Claude C.L.E.A.R. review run as their own workflows.

## Claude Code setup

| Piece | Where | What it does |
|---|---|---|
| Project memory | [CLAUDE.md](CLAUDE.md) | Stack, architecture decisions, conventions, OWASP checklist, Definition of Done |
| Hooks | [.claude/hooks/](.claude/hooks/) | `format-edited-file.sh` (PostToolUse: Prettier on each edit); `test-gate.sh` (Stop: blocks finishing while tests fail) |
| Sub-agents | [.claude/agents/](.claude/agents/) | `test-writer` (red tests first), `security-reviewer` (OWASP pass), `clear-reviewer` (C.L.E.A.R. PR review) |
| Skills | [.claude/skills/](.claude/skills/) | `story-check`: checks a change against its PRD user story; `/mockup` (PR #20): HTML mockup + screenshot |
| MCP | [.mcp.json](.mcp.json) | Playwright MCP for checking pages in a browser |
| Permissions | [.claude/settings.json](.claude/settings.json) | Allowed commands; secrets files denied |

## HW4: where to find each deliverable

| Rubric item | Evidence |
|---|---|
| **Part 1: CLAUDE.md & setup** | [CLAUDE.md](CLAUDE.md) (stack, architecture decisions, conventions, testing strategy, do's/don'ts, `@docs/PRD.md` / `@docs/model-science.md` / `@AGENTS.md` imports) · permissions in [.claude/settings.json](.claude/settings.json) · `/init` output and two iterations in [docs/claude-md-history/](docs/claude-md-history/README.md) · context strategy in CLAUDE.md §Context management and [session log §5](docs/session-log.md) |
| **Part 2: Explore→Plan→Implement→Commit** | Story 2 ("why this date"): explore notes [docs/features/why-explanation.md](docs/features/why-explanation.md) (`4d158e7`) → approved plan [docs/plans/why-explanation-plan.md](docs/plans/why-explanation-plan.md) (`a2b5236`) → implement commits `f26944c`…`8eeb78e` |
| **Part 3: TDD** | Story 1 model: acceptance criteria in [docs/features/watering-prediction.md](docs/features/watering-prediction.md); `test(...): red` / `feat(...): green` / `refactor(...)` commits `875a420`…`b620c8f`; Stryker 100 % |
| **Part 4: Reflection & log** | [docs/reflection.md](docs/reflection.md) · [docs/session-log.md](docs/session-log.md) |

`git log --oneline --reverse` shows the full workflow.
