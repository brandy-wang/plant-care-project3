import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AiClient, AiRequest } from "@/lib/ai/ai-client";

const seen: AiRequest[] = [];
const fakeClient: AiClient = {
  async generate(request) {
    seen.push(request);
    const text = JSON.stringify({ answer: "In 9–13 days.", numbersUsed: [{ label: "Range", value: "9–13 days" }] });
    return { content: { role: "model", parts: [{ text }] }, functionCalls: [], text };
  },
};
const createGeminiClient = vi.fn((_apiKey: string) => fakeClient);
vi.mock("@/lib/ai/gemini-client", () => ({ createGeminiClient }));

const { POST } = await import("./route");

let ipCounter = 0;
const post = (body: unknown, ip = `203.0.113.${++ipCounter}`) =>
  POST(
    new Request("http://localhost/api/plants/ask", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(() => {
  seen.length = 0;
  createGeminiClient.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/plants/ask", () => {
  it("answers with the built-in explanation when GEMINI_API_KEY is not set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const res = await post({ question: "Why so soon?", sample: "pothos" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ source: "built-in", fallbackReason: "no-key" });
    expect(body.answer).toMatch(/^Water in 9–13 days\./);
    expect(createGeminiClient).not.toHaveBeenCalled();
  });

  it("asks Gemini with a server-built context when the key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
    const res = await post({ question: "  Why so soon?  ", sample: "calathea" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "gemini", answer: "In 9–13 days." });
    expect(createGeminiClient).toHaveBeenCalledTimes(1);
    const prompt = seen[0].contents[0].parts![0].text!;
    expect(prompt).toContain('"species":"Calathea orbifolia"');
    expect(prompt).toContain("Question: Why so soon?");
    expect(prompt).not.toContain("Bathroom"); // the sample's room is location, never sent
  });

  it.each([
    ["not JSON", "{oops"],
    ["unknown sample", { question: "Why?", sample: "monstera" }],
    ["missing question", { sample: "pothos" }],
    ["empty question", { question: "   ", sample: "pothos" }],
    ["question over 300 chars", { question: "x".repeat(301), sample: "pothos" }],
    ["client-supplied context", { question: "Why?", sample: "pothos", context: { species: "x" } }],
  ])("returns 400 for %s", async (_name, body) => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("allows 5 requests a minute per IP, then 429 with Retry-After", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const ip = "198.51.100.99";
    for (let i = 0; i < 5; i++) expect((await post({ question: "Why?", sample: "pothos" }, ip)).status).toBe(200);
    const blocked = await post({ question: "Why?", sample: "pothos" }, ip);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await post({ question: "Why?", sample: "pothos" }, "198.51.100.100")).status).toBe(200);
  });
});
