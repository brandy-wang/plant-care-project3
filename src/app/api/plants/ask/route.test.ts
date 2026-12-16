import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AiClient, AiRequest } from "@/lib/ai/ai-client";
import { createPlant, createTestDb, type Db, type Plant } from "@/lib/db";

const seen: AiRequest[] = [];
const fakeClient: AiClient = {
  async generate(request) {
    seen.push(request);
    const text = JSON.stringify({ answer: "In 9–13 days.", numbersUsed: [{ label: "Range", value: "9–13 days" }] });
    return { content: { role: "model", parts: [{ text }] }, functionCalls: [], text };
  },
};
const createGeminiClient = vi.fn(() => fakeClient);
vi.mock("@/lib/ai/gemini-client", () => ({ createGeminiClient }));

const backupText = JSON.stringify({ answer: "In 6–10 days.", numbersUsed: [{ label: "Range", value: "6–10 days" }] });
const backupClient: AiClient = {
  async generate() {
    return { content: { role: "model", parts: [{ text: backupText }] }, functionCalls: [], text: backupText };
  },
};
const createOpenRouterClient = vi.fn<(key: string, model?: string) => AiClient>(() => backupClient);
vi.mock("@/lib/ai/openrouter-client", () => ({ createOpenRouterClient }));

// The signed-in user comes from the Clerk session; here a variable stands in for it.
let signedInAs: string | null = "owner";
vi.mock("@/lib/auth/session", () => ({ currentUserId: async () => signedInAs }));

let db: Db;
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  getDb: async () => db,
}));

const { POST } = await import("./route");

let plant: Plant;
let otherPlant: Plant;
const base = {
  speciesId: "calathea",
  categoryId: "prayer-plants",
  windowDirection: "E",
  windowDistance: "near",
  potDiameterCm: 15,
  soil: "peat",
  arrivedOn: "2026-12-01",
};
beforeAll(async () => {
  db = await createTestDb();
  plant = await createPlant(db, "owner", { ...base, nickname: "Bathroom Orbi" });
  otherPlant = await createPlant(db, "someone-else", { ...base, nickname: "Theirs" });
}, 30_000);

let userCounter = 0;
/** A fresh user with one plant, so a test doesn't use up "owner"'s 5-a-minute limit. */
async function freshPlant() {
  signedInAs = `user-${++userCounter}`;
  return createPlant(db, signedInAs, { ...base, nickname: "Fresh" });
}
const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/plants/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  seen.length = 0;
  createGeminiClient.mockClear();
  createOpenRouterClient.mockClear();
  // Never call a real provider from tests, even when the shell exports a key.
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubEnv("OPENROUTER_MODEL", "");
  signedInAs = "owner";
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/plants/ask", () => {
  it("answers with the built-in explanation when neither AI key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const res = await post({ question: "Why so soon?", plantId: plant.id });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "built-in", fallbackReason: "no-key" });
    expect(createGeminiClient).not.toHaveBeenCalled();
  });

  it("asks Gemini about the owner's plant with a server-built context", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    const res = await post({ question: "  Why so soon?  ", plantId: plant.id });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "gemini", answer: "In 9–13 days." });
    const prompt = seen[0].contents[0].parts![0].text!;
    expect(prompt).toContain("Question: Why so soon?");
    expect(prompt).not.toContain("Orbi"); // the nickname is the user's words, never sent
    expect(prompt).not.toContain("owner");
  });

  it("asks the OpenRouter backup when only OPENROUTER_API_KEY is set", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "or-test-key-not-real");
    const res = await post({ question: "Why so soon?", plantId: (await freshPlant()).id });
    expect(await res.json()).toMatchObject({ source: "openrouter", answer: "In 6–10 days." });
    expect(createOpenRouterClient).toHaveBeenCalledWith("or-test-key-not-real", undefined);
    expect(createGeminiClient).not.toHaveBeenCalled();
  });

  it("uses OPENROUTER_MODEL when set", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "or-test-key-not-real");
    vi.stubEnv("OPENROUTER_MODEL", "z-ai/glm-5.3:free");
    await post({ question: "Why so soon?", plantId: (await freshPlant()).id });
    expect(createOpenRouterClient).toHaveBeenCalledWith("or-test-key-not-real", "z-ai/glm-5.3:free");
  });

  it("tries OpenRouter first and answers with Gemini when OpenRouter fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    vi.stubEnv("OPENROUTER_API_KEY", "or-test-key-not-real");
    createOpenRouterClient.mockReturnValueOnce({
      generate: async () => {
        throw Object.assign(new Error("Provider returned error"), { status: 503 });
      },
    });
    const res = await post({ question: "Why so soon?", plantId: (await freshPlant()).id });
    expect(await res.json()).toMatchObject({ source: "gemini", answer: "In 9–13 days." });
    expect(createOpenRouterClient).toHaveBeenCalledTimes(1);
  });

  it("answers with OpenRouter when both keys are set and it succeeds", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    vi.stubEnv("OPENROUTER_API_KEY", "or-test-key-not-real");
    const res = await post({ question: "Why so soon?", plantId: (await freshPlant()).id });
    expect(await res.json()).toMatchObject({ source: "openrouter", answer: "In 6–10 days." });
  });

  it("returns 401 when signed out", async () => {
    signedInAs = null;
    expect((await post({ question: "Why?", plantId: plant.id })).status).toBe(401);
  });

  it("returns 404 for another user's plant or an unknown id", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await post({ question: "Why?", plantId: otherPlant.id })).status).toBe(404);
    expect((await post({ question: "Why?", plantId: "00000000-0000-4000-8000-000000000000" })).status).toBe(404);
  });

  it.each([
    ["not JSON", "{oops"],
    ["plant id that is not a UUID", { question: "Why?", plantId: "pothos" }],
    ["missing question", { plantId: "11111111-1111-4111-8111-111111111111" }],
    ["empty question", { question: "   ", plantId: "11111111-1111-4111-8111-111111111111" }],
    ["question over 300 chars", { question: "x".repeat(301), plantId: "11111111-1111-4111-8111-111111111111" }],
    ["client-supplied context", { question: "Why?", plantId: "11111111-1111-4111-8111-111111111111", context: {} }],
  ])("returns 400 for %s", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
  });

  it("allows 5 questions a minute per user, then 429 with Retry-After", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    signedInAs = `busy-user-${++userCounter}`;
    const mine = await createPlant(db, signedInAs, { ...base, nickname: "Busy" });
    for (let i = 0; i < 5; i++) expect((await post({ question: "Why?", plantId: mine.id })).status).toBe(200);
    const blocked = await post({ question: "Why?", plantId: mine.id });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    signedInAs = "owner";
    expect((await post({ question: "Why?", plantId: plant.id })).status).toBe(200);
  });
});
