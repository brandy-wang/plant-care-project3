# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project context
Transparent plant care app (course project P3). It predicts watering *before* a plant shows stress, from a
published-science model, and always shows **why** with the numbers, as a range ("water in 3–5 days").
Owners manage plants; sitters only see today's tasks for shared plants.

- Product requirements, roles and user stories: @docs/PRD.md
- Model equations, constants and citations: @docs/model-science.md
- Next.js version notes (auto-maintained by `next dev`): @AGENTS.md

## Tech stack
- **Next.js 16** App Router in `src/app/`, React 19, TypeScript `strict`, Tailwind CSS v4.
- **Postgres** on Neon (via the Vercel Marketplace) with **Drizzle ORM** (`drizzle-orm` 0.45.x, migrations in
  `drizzle/`). Without `DATABASE_URL` the data layer uses in-process **PGlite** (local dev and all tests).
- **Clerk** (`@clerk/nextjs`) for sign-in; roles (owner, plant sitter) and invites are our own tables.
  Next 16 uses `src/proxy.ts` (not `middleware.ts`) for route protection.
- **Gemini 4 Hydrogen** via `@google/genai`, optional: explains and answers questions using the model functions as
  tools. It never computes care dates. If Gemini fails or has no key, a free OpenRouter model gets the same request
  (`src/lib/ai/openrouter-client.ts`, plain fetch); with neither key the app falls back to `src/lib/explain/`.
- **Validation:** zod at every trust boundary (server actions, route handlers, LLM output).
- **Testing:** Vitest (node env), fast-check property tests, Stryker mutation testing.
- Deploy target: Vercel.
- Local Node lives at `~/.local/node/bin` (no system Node). Prefix shell commands with
  `export PATH=~/.local/node/bin:$PATH`.

## Commands
- `npm run dev` / `npm run build` / `npm run lint`
- `npm run typecheck` — runs `next typegen` first; without it `PageProps<"/plants/[id]">` fails to typecheck
- `npm test` — all tests once; `npx vitest run src/lib/model/vpd.test.ts -t "name"` for one test
- `npm run coverage` — V8 coverage for `src/lib/**`
- `npm run mutate` — Stryker over `src/lib/model/**`; build breaks below 75 % mutation score

## Architecture decisions
1. **The model is pure functions** in `src/lib/model/` — no I/O, no `Date.now()`, no React, no DB. Inputs
   in, numbers out. This is what makes it TDD-able, property-testable and reusable as agent tools.
2. **Predictions are ranges, never single dates.** `predictWatering` returns `{ earliestDays, latestDays }`
   plus the intermediate factors (VPD, DLI, budget, daily loss) so the UI and the agent can explain it.
3. **Explanations are derived, not written.** `src/lib/explain/` turns model factors into plain-language
   sentences; UI and agent render those, they do not re-derive numbers.
4. **Server components fetch, model computes, client components render.** Data access (Postgres) will live in
   `src/lib/db/` and is the only layer allowed to do I/O. Until then `src/lib/plants/sample-plants.ts` is
   the stand-in; dynamic routes use it for `generateStaticParams` (Cache Components needs ≥ 1 param).
5. **Units in names**: `tempC`, `rhPct`, `potDiameterCm`, `lossLPerDay`, `dli` (mol·m⁻²·d⁻¹), `vpdKPa`.

## Coding conventions
- Named exports only; one concept per file; file names kebab-case (`predict-watering.ts`).
- Validate inputs at model boundaries and throw `RangeError` with the parameter name in the message.
- Every science constant is a named `const` with a comment citing `docs/model-science.md`.
- Tests sit next to code: `foo.ts` ↔ `foo.test.ts`. Prefer `toBeCloseTo` for floats.
- Commit messages: Conventional Commits. TDD commits use `test(scope): red — …`, `feat(scope): green — …`,
  `refactor(scope): …`.

## Testing strategy
- **Strict TDD for `src/lib/**`:** write a failing test, commit it (red), write the minimum code to pass
  (green), commit, then refactor with tests green. One acceptance criterion per cycle.
- **Example tests** pin reference values from `docs/model-science.md` (e.g. SVP(20 °C) ≈ 2.338 kPa).
- **Property tests (fast-check)** pin monotonicity: higher VPD or light ⇒ never later watering; bigger pot
  or more retentive soil ⇒ never sooner; `earliestDays ≤ latestDays` and both ≥ 1.
- **Mutation testing (Stryker)** on the model before merging model changes.
- UI is checked by running the app; no snapshot tests.

## Claude Code setup
- **Hooks** (`.claude/settings.json`): PostToolUse formats every file Claude edits with Prettier; a Stop hook runs
  the unit tests and blocks finishing while they fail (quality gate).
- **Sub-agents** (`.claude/agents/`): `test-writer` (red step of TDD), `security-reviewer` (OWASP pass on a diff),
  `clear-reviewer` (C.L.E.A.R. review of another agent's PR: Context, Logic, Evidence, Architecture, Risk).
- **Skills** (`.claude/skills/`): `/story-check` (audit one user story); `/mockup` (HTML mockup + screenshot) arrives with PR #20.
- **MCP** (`.mcp.json`): Playwright, for mockups and checking the running app.
- **Pre-commit** (husky): secretlint blocks commits that contain keys or tokens.

## Security (OWASP Top 10, 2021)
- **A01 Broken access control:** every server action and query takes the user id from `await auth()` on the server
  and scopes by it. Owners touch only their plants; sitters only shared plants, between the share's dates, and only
  to log care. Never trust an id or role sent by the client.
- **A02 Cryptographic failures:** invite tokens come from `crypto.randomBytes`, are stored only as a SHA-256 hash,
  compared in constant time, and expire. Secrets live only in env vars; only `NEXT_PUBLIC_*` reaches the browser.
- **A03 Injection:** parse all input with zod; Drizzle query builder or `sql` templates with bound values only.
- **A04 Insecure design:** the LLM is advisory; dates always come from the tested model.
- **A05 Security misconfiguration:** no debug routes; `.env*` never committed (pre-commit secretlint, CI Gitleaks).
- **A06 Vulnerable components:** `npm audit --audit-level=high` must pass in CI.
- **A07 Identification and authentication failures:** Clerk handles sessions; `src/proxy.ts` protects app routes.
- **A08 Software and data integrity:** lockfile committed; CI installs with `npm ci`.
- **A09 Logging failures:** log server errors without user data; show users a generic message.
- **A10 SSRF:** the server only calls fixed hosts (Clerk, Neon, Gemini); never fetch a user-supplied URL.
- **LLM data:** prompts to Gemini carry plant data only (no names, emails, tokens or precise location).

## Definition of Done (every PR)
- Acceptance criteria in the linked issue are met and checked off in the PR.
- Tests pass (`npm test`, typecheck, lint, format); `src/lib/**` coverage stays ≥ 70 %; TDD features have the
  failing test committed before the implementation.
- **Security:** no secrets in the diff; input validated with zod; data access scoped to the signed-in user;
  `security-reviewer` run on PRs touching auth, data access, invites or the LLM.
- PR has a C.L.E.A.R. review and an AI disclosure (tool, % AI-generated, human review).

## Do
- Read the relevant guide in `node_modules/next/dist/docs/` before writing routes or server components
  (Next 16 + `cacheComponents` differ from older Next.js).
- Run `npm test && npm run typecheck && npm run lint && npm run format:check` before every commit.
- Keep commits small and phase-labelled so the history shows Explore→Plan→Implement→Commit and red/green/refactor.
- Use Plan mode for anything touching more than two files.
- Compute test reference values with unrounded arithmetic (a quick `python3 -c` is fine); hand-rounded
  intermediates produced a false red in AC5.
- Keep refactor commits behaviour-preserving. New behaviour found mid-refactor (e.g. NaN rejection,
  the `capped` flag) gets its own red → green cycle.
- Run `npm run mutate` after changing `src/lib/model/**` and kill survivors with new tests.

## Don't
- Don't put model maths in components, route handlers or agent prompts.
- Don't show a single watering date or a number without its "why".
- Don't add plant-ID-from-photo or smart-sensor features (out of scope).
- Don't write implementation code before its failing test exists in `src/lib/**`.
- Don't edit `AGENTS.md` by hand (regenerated by `next dev`), `.env*`, or `package-lock.json` directly.

## Context management
- `/clear` between unrelated tasks (e.g. after finishing a TDD cycle set, before starting a UI feature).
- `/compact Keep: current acceptance criterion, failing test name, files touched` when a long TDD session nears the limit.
- `claude --continue` to resume the last session after a break instead of re-explaining.
- Long-lived knowledge goes in this file or `docs/`, not in chat.
