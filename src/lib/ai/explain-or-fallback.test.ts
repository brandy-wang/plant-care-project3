import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@google/genai";
import type { AiClient, AiResponse } from "./ai-client";
import { ASK_TIMEOUT_MS, builtInAnswer, explainOrFallback } from "./explain-or-fallback";
import { toPlantContext } from "./plant-context";

const context = toPlantContext({
  speciesCommonName: "Golden pothos",
  plant: { potDiameterCm: 15, soil: "standard", preference: "average" },
  env: { tempC: 22, rhPct: 50, dli: 5 },
  now: new Date("2026-12-14T12:00:00Z"),
  careEvents: [],
});

const QUESTION = "Why water so soon this week?";
const goodAnswer = { answer: "In 9–13 days.", numbersUsed: [{ label: "Range", value: "9–13 days" }] };
const text = (t: string): AiResponse => ({
  content: { role: "model", parts: [{ text: t }] },
  functionCalls: [],
  text: t,
});
const clientFrom = (generate: AiClient["generate"]): AiClient => ({ generate });

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("builtInAnswer — the deterministic explanation", () => {
  it("joins the headline and the reasons", () => {
    const a = builtInAnswer(context);
    expect(a.answer).toMatch(/^Water in 9–13 days\. The air's drying pull/);
    expect(a.answer).toContain("medium light");
    expect(a.answer).toContain("298 mL");
  });

  it("lists the range and each reason's number", () => {
    expect(builtInAnswer(context).numbersUsed).toEqual([
      { label: "Watering range", value: "9–13 days" },
      { label: "Humidity", value: "VPD 1.32 kPa" },
      { label: "Light", value: "DLI 5.0 mol/m²/day" },
      { label: "Pot", value: "15 cm pot, standard mix" },
    ]);
  });

  it("keeps the 'check by hand' headline when capped", () => {
    const capped = toPlantContext({
      speciesCommonName: "Golden pothos",
      plant: { potDiameterCm: 15, soil: "standard", preference: "average" },
      env: { tempC: 20, rhPct: 100, dli: 0 },
      now: new Date("2026-12-14T12:00:00Z"),
      careEvents: [],
    });
    expect(builtInAnswer(capped).answer).toMatch(/^Check the soil by hand — it's drying very slowly\. /);
  });
});

describe("explainOrFallback — never throws, always answers", () => {
  it("returns Gemini's answer on success", async () => {
    const client = clientFrom(async () => text(JSON.stringify(goodAnswer)));
    await expect(explainOrFallback({ question: QUESTION, context, client })).resolves.toEqual({
      source: "gemini",
      ...goodAnswer,
    });
  });

  it("falls back with no client (no GEMINI_API_KEY)", async () => {
    await expect(explainOrFallback({ question: QUESTION, context, client: null })).resolves.toEqual({
      source: "built-in",
      fallbackReason: "no-key",
      ...builtInAnswer(context),
    });
  });

  it("falls back when the SDK throws", async () => {
    const client = clientFrom(async () => {
      throw new Error("socket hang up");
    });
    const r = await explainOrFallback({ question: QUESTION, context, client });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "error", answer: builtInAnswer(context).answer });
  });

  it("falls back when generate throws synchronously", async () => {
    const client = clientFrom(() => {
      throw new Error("boom");
    });
    await expect(explainOrFallback({ question: QUESTION, context, client })).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "error",
    });
  });

  it("falls back on a 429 rate limit", async () => {
    const client = clientFrom(async () => {
      throw new ApiError({ message: "Resource exhausted", status: 429 });
    });
    await expect(explainOrFallback({ question: QUESTION, context, client })).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "rate-limited",
    });
  });

  it("falls back when the JSON fails zod", async () => {
    const client = clientFrom(async () => text(JSON.stringify({ answer: "", numbersUsed: [] })));
    await expect(explainOrFallback({ question: QUESTION, context, client })).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "invalid-output",
    });
  });

  it("falls back on an invalid question without calling Gemini", async () => {
    const generate = vi.fn(async () => text(JSON.stringify(goodAnswer)));
    const r = await explainOrFallback({ question: "x".repeat(301), context, client: clientFrom(generate) });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "invalid-question" });
    expect(generate).not.toHaveBeenCalled();
  });

  it(`times out after ${ASK_TIMEOUT_MS} ms, aborts the request, and falls back`, async () => {
    expect(ASK_TIMEOUT_MS).toBe(20_000);
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    // A client that ignores the signal and never settles: Promise.race must still end it.
    const client = clientFrom((request) => {
      seen = request.signal;
      return new Promise<AiResponse>(() => {});
    });
    const pending = explainOrFallback({ question: QUESTION, context, client });
    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS - 1);
    expect(seen?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ source: "built-in", fallbackReason: "timeout" });
    expect(seen?.aborted).toBe(true);
  });

  it("clears the timer after a fast answer", async () => {
    vi.useFakeTimers();
    const client = clientFrom(async () => text(JSON.stringify(goodAnswer)));
    await expect(explainOrFallback({ question: QUESTION, context, client })).resolves.toMatchObject({
      source: "gemini",
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("logs only the fallback reason, never the question or the error text", async () => {
    const client = clientFrom(async () => {
      throw new Error(`upstream echoed: ${QUESTION}`);
    });
    await explainOrFallback({ question: QUESTION, context, client });
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain("error");
    expect(logged).not.toContain(QUESTION);
  });
});
