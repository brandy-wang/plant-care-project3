# Postgres host and ORM for Plantcast (P3)

Research for issue #4 (part of the P3 planning map, #3). Sources fetched 2026-12-11.

## Recommendation

Use **Neon, installed from the Vercel Marketplace** (Vercel-managed integration, Free plan, Preview Branching on),
with **Drizzle ORM pinned to the stable line** (`drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`) and the plain
**`pg` (node-postgres) driver** with `attachDatabasePool` from `@vercel/functions`. "Vercel Postgres" no longer
exists. Vercel moved existing databases to Neon in Dec 2024, so Neon via the Marketplace is the default path [1].
The integration injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`, and it creates a copy-on-write DB
branch for each preview deployment [2]. Drizzle beats Prisma here for three reasons: it is plain TypeScript with
no codegen step; its migrations are ordinary SQL files you commit; and Prisma is mid-transition right now. The
`prisma` CLI's npm `latest` tag is an 8.0 RC while `@prisma/client` is 7.10.1, and Prisma 7 adds ESM-only,
driver-adapter and generator-output changes [6][7]. Run Vitest integration tests against in-process
**PGlite**, which needs no Docker, no secrets and no Neon compute hours. Run `drizzle-kit migrate` in
GitHub Actions against the unpooled URL.

## Options compared

| | Neon via Vercel Marketplace | Neon direct (Neon-managed integration) | Other Marketplace Postgres (Supabase, Prisma Postgres) |
|---|---|---|---|
| Setup | One click in Vercel, env vars injected [2] | Separate Neon account, link to Vercel | One click, but each provider has its own model |
| Preview DB branches | Yes, `preview/<git-branch>` per branch [2] | Yes | Varies; not researched |
| Billing | Through Vercel invoice [2] | Neon | Varies |
| Caveats | Uninstalling deletes all its DBs; no `neon login` CLI, API key only; can't move the project out later [2] | Slightly more setup | Not worth exploring with a week left |

| | Drizzle (0.45.4 stable) | Prisma 7 (7.10.1) |
|---|---|---|
| Schema | TS file (`pgTable`) | `schema.prisma` + `prisma generate` |
| Migrations | `drizzle-kit generate` writes SQL; `drizzle-kit migrate` applies them [4] | `prisma migrate dev/deploy` |
| Neon/Vercel drivers | `node-postgres`, `neon-http`, `neon-serverless`, `pglite` subpaths all ship in 0.45.4 (checked with `npm view ... exports`) [3][5] | Driver adapter now **required** (`@prisma/adapter-pg`/`-neon`) [7] |
| Project impact | None beyond deps | ESM-only (`"type": "module"`), generator `output` required, `generate` no longer runs after migrate, env vars not auto-loaded [7] |
| Version risk | Docs now default to `@rc` (1.0.0-rc.6). **Don't copy `@rc` installs**; pin 0.45.x / 0.31.x [3][6] | `npm i -D prisma` installs `8.0.0-rc.43` (CLI `latest`) against client 7.10.1; quickstart docs already describe Prisma 8 [6][8] |

**Driver choice.** Use one driver everywhere: `drizzle-orm/node-postgres` with a global `pg.Pool` and
`attachDatabasePool(pool)`. Vercel's Fluid-compute guidance recommends this: a global pool, a short idle timeout,
and a minimum pool size of 1 [9]. `neon-http` is faster for single queries but can't do interactive transactions [3].
It isn't worth a second code path.

## Free-tier limits that matter

Neon Free is $0 with no card [10]:
- 1 GB storage per project; exceeding it blocks writes.
- 100 CU-hours per project per month and 5 GB egress; exhausting either suspends compute until next month. Data is kept.
- **10 branches per project; hitting the limit blocks branch creation.**
- Scales to zero after 5 minutes idle, so the first query after idle has a cold start.
- 6-hour point-in-time restore and 1 manual snapshot.

**The branch limit is the real constraint.** The map has 14 sub-issues built branch-per-PR, and each preview
creates a `preview/<git-branch>` Neon branch. Those branches are deleted only when their Vercel deployments are
deleted [2]. Neon's page says Vercel's default retention is 6 months [2]. Vercel's own retention page (updated
2026-09) says 30 days for Hobby/Pro, and keeps the latest preview of any branch with an open PR [11]. Either way,
**clean up on PR close**: add a workflow that runs `neondatabase/delete-branch-action@v3` for
`preview/${{ github.head_ref }}` [12]. Neon branch expiration (max 30 days) is a backup option [13]. Do not
also let Actions create `preview/pr-N` branches, which would double the count.

## Migrations in GitHub Actions

- **Production:** on push to `main`, a job runs `npx drizzle-kit migrate` with `DATABASE_URL_UNPOOLED` (a repo
  secret). Migrations always use the direct/unpooled URL; the app uses the pooled one [2][8].
- **Previews:** a preview branch is copied from `main`, so a PR's new migration isn't on it yet. Pick one:
  - (a) Run `drizzle-kit migrate` in the Vercel build command for preview builds. The branch-specific env vars
    exist at build time. This is the simplest option.
  - (b) An Actions job uses `neondatabase/create-branch-action@v6` with the same `preview/<head_ref>` name; it
    returns the existing branch if there is one. The job then migrates via the `db_url` output [12].
    *Unverified:* whether Vercel's integration reuses a branch Actions created first.
- Needs `NEON_API_KEY` (secret) and `NEON_PROJECT_ID` (variable) on the repo [12]. With the Vercel-managed
  integration, CLI/API access is by API key only [2].

## Testing approach (Vitest)

- **Primary: PGlite in-process.** Use `@electric-sql/pglite` 0.6.3 with `drizzle-orm/pglite` [5]. It runs in the
  existing `environment: "node"` Vitest setup with no Docker, no secrets and no Neon CU-hours.
  - Functions in `src/lib/db/` take an injected Drizzle database: prod passes node-postgres, tests pass PGlite.
    This keeps CLAUDE.md decision 4 (only `src/lib/db/` does I/O) and keeps tests fast.
  - Apply the **real migration files** with `migrate()` from `drizzle-orm/pglite/migrator`, so the SQL itself
    is tested.
  - Use one in-memory PGlite per test file, since Vitest runs files in parallel.
- **Alternative for driver parity:** a GitHub Actions `services: postgres` container, testing with the same `pg`
  driver. It costs a Docker service and doesn't run locally without Docker. Add it later only if PGlite differs
  from real Postgres somewhere.
- The PR migration step against the Neon branch is the "real Postgres" check.

## Next.js 16 + `cacheComponents` notes

The ORM choice doesn't affect this; **where queries run** does [14]:
- DB reads that must be fresh go in an async component under `<Suspense>`.
- Shared data can use `'use cache'` + `cacheLife(...)`. A cached function can't read cookies, so pass the user id
  in as an argument.
- Any DB read in `'use cache'` or `generateStaticParams` runs during `next build`. The CI build stage will then
  need a `DATABASE_URL`, unless those reads stay request-time. For a first pass, keep owner/sitter data dynamic,
  behind Suspense.

## Risks

- **Branch cap (10)** blocks previews mid-sprint without PR-close cleanup (above).
- **CU-hours (100/month)** could run out if CI hits Neon on every push. Keep tests on PGlite.
- **Integration lock-in:** uninstalling the Vercel-managed integration deletes its databases [2]. Install it
  once, on the account that will own the project.
- **Drizzle docs/version skew:** the docs show v1 (rc) syntax. Stick to the core APIs (`pgTable`,
  select/insert/update, `drizzle-kit generate/migrate`) and avoid v1-only features such as relational queries v2.
- **Cold starts:** scale-to-zero after 5 minutes adds latency to the first request in a demo. Warm the app
  before presenting.
- The repo `CLAUDE.md` still says "Vercel Postgres/Neon". That wording is stale but harmless, so update it when
  `src/lib/db/` is wired.

## Open questions for the team

1. Whose Vercel account/team owns the project and installs the Neon integration? Hobby is single-member, and
   uninstalling deletes the DBs.
2. Who adds `NEON_API_KEY`, `NEON_PROJECT_ID` and `DATABASE_URL_UNPOOLED` to the GitHub repo?
3. Should preview migrations use option (a), the Vercel build command, or (b), Actions? (a) is recommended for
   simplicity.

## Sources (all fetched 2026-12-11)

1. Vercel, "Postgres on Vercel": https://vercel.com/docs/postgres
2. Neon, "Vercel-Managed Integration": https://neon.com/docs/guides/vercel-managed-integration
3. Drizzle, "Connect Neon": https://orm.drizzle.team/docs/connect-neon
4. Drizzle, "Migrations": https://orm.drizzle.team/docs/migrations
5. Drizzle, "Connect PGlite": https://orm.drizzle.team/docs/connect-pglite
6. npm registry dist-tags (`npm view <pkg> dist-tags`): https://www.npmjs.com/package/drizzle-orm ,
   https://www.npmjs.com/package/drizzle-kit , https://www.npmjs.com/package/prisma ,
   https://www.npmjs.com/package/@prisma/client , https://www.npmjs.com/package/@electric-sql/pglite
7. Prisma, "Upgrade to Prisma ORM 7": https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7
8. Prisma, "Neon" (v6 guide; used only for direct-vs-pooled URL guidance): https://www.prisma.io/docs/orm/overview/databases/neon
9. Vercel, "Connection pooling with Vercel Functions": https://vercel.com/guides/connection-pooling-with-functions
10. Neon pricing: https://neon.com/pricing
11. Vercel, "Deployment Retention": https://vercel.com/docs/deployments/retention
12. Neon, "Automate branching with GitHub Actions": https://neon.com/docs/guides/branching-github-actions
13. Neon, "Branch expiration": https://neon.com/docs/guides/branch-expiration
14. Next.js 16.4 bundled docs, `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`
    (also https://nextjs.org/docs/app/getting-started/caching)
