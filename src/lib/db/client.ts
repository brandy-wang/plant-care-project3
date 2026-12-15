import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { neon } from "@neondatabase/serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

/** Any Drizzle Postgres database with our schema: Neon in production, PGlite locally and in tests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, typeof schema, any>;

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

/** A fresh in-memory PGlite database with every migration applied. One per test file. */
export async function createTestDb(): Promise<Db> {
  const db = drizzlePglite({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

let dbPromise: Promise<Db> | undefined;

/**
 * The app's database. With DATABASE_URL (Neon, set by the Vercel integration) it uses Neon's HTTP driver;
 * migrations run in the deploy step. Without it, a file-backed PGlite in .pglite/ is created and migrated on
 * first use, so `npm run dev` works with no setup.
 */
export function getDb(): Promise<Db> {
  dbPromise ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (url) return drizzleNeon({ client: neon(url), schema }) as unknown as Db;
    // On Vercel a local PGlite would be thrown away on every cold start: fail loudly instead.
    if (process.env.VERCEL) throw new Error("DATABASE_URL is not set: connect Neon to this Vercel project");
    // PGLITE_DIR lets E2E use its own folder: two servers must never open the same PGlite files.
    const dir = path.join(process.cwd(), process.env.PGLITE_DIR || ".pglite");
    const db = drizzlePglite({ client: new PGlite(dir), schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return db;
  })();
  // Don't cache a failed start: the next request tries again instead of failing until a restart.
  dbPromise.catch(() => {
    dbPromise = undefined;
  });
  return dbPromise;
}
