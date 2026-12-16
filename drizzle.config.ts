import { defineConfig } from "drizzle-kit";

// Migrations are plain SQL in drizzle/, generated from src/lib/db/schema.ts with `npm run db:generate`.
// `npm run db:migrate` applies them to DATABASE_URL_UNPOOLED (Neon direct connection) or DATABASE_URL.
export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});
