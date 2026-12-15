import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("refuses to start on Vercel without DATABASE_URL instead of using a throwaway local database", async () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DATABASE_URL", "");
  const { getDb } = await import("./client");
  await expect(getDb()).rejects.toThrow(/DATABASE_URL/);
});
