import fs from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Locally the Clerk keys and E2E_OWNER_EMAIL live in .env.local; CI sets them from repo secrets.
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");

// E2E runs against a production build (`next build && next start`), as in CI (#22).
// No DATABASE_URL is needed: the data layer falls back to in-process PGlite.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /global\.setup\.ts/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    // Never reuse a running `npm run dev`: it loads .env.local, so its AI keys would make real calls.
    reuseExistingServer: false,
    timeout: 180_000,
    // Never call Gemini or OpenRouter from tests (the app answers with its built-in explanation), and keep test data
    // in an in-memory PGlite, apart from `npm run dev`.
    env: { GEMINI_API_KEY: "", OPENROUTER_API_KEY: "", PGLITE_DIR: "memory" },
  },
});
