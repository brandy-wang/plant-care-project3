import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@google/genai";
import type { AiClient, AiResponse } from "./ai-client";
import {
  ASK_TIMEOUT_MS,
  builtInAnswer,
  explainOrFallback,
  PRIMARY_SHARE_MS,
  type Provider,
} from "./explain-or-fallback";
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
const openRouter = (client: AiClient): Provider => ({ source: "openrouter", client });
const gemini = (client: AiClient): Provider => ({ source: "gemini", client });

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
  it("returns the primary's answer, labelled with its source", async () => {
    const client = clientFrom(async () => text(JSON.stringify(goodAnswer)));
    await expect(explainOrFallback({ question: QUESTION, context, primary: openRouter(client) })).resolves.toEqual({
      source: "openrouter",
      ...goodAnswer,
    });
  });

  it("falls back with no provider (no AI keys)", async () => {
    await expect(explainOrFallback({ question: QUESTION, context, primary: null })).resolves.toEqual({
      source: "built-in",
      fallbackReason: "no-key",
      ...builtInAnswer(context),
    });
  });

  it("falls back when the SDK throws", async () => {
    const client = clientFrom(async () => {
      throw new Error("socket hang up");
    });
    const r = await explainOrFallback({ question: QUESTION, context, primary: openRouter(client) });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "error", answer: builtInAnswer(context).answer });
  });

  it("falls back when generate throws synchronously", async () => {
    const client = clientFrom(() => {
      throw new Error("boom");
    });
    await expect(
      explainOrFallback({ question: QUESTION, context, primary: openRouter(client) }),
    ).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "error",
    });
  });

  it("falls back on a 429 rate limit", async () => {
    const client = clientFrom(async () => {
      throw new ApiError({ message: "Resource exhausted", status: 429 });
    });
    await expect(
      explainOrFallback({ question: QUESTION, context, primary: openRouter(client) }),
    ).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "rate-limited",
    });
  });

  it("falls back when the JSON fails zod", async () => {
    const client = clientFrom(async () => text(JSON.stringify({ answer: "", numbersUsed: [] })));
    await expect(
      explainOrFallback({ question: QUESTION, context, primary: openRouter(client) }),
    ).resolves.toMatchObject({
      source: "built-in",
      fallbackReason: "invalid-output",
    });
  });

  it("falls back on an invalid question without calling the AI", async () => {
    const generate = vi.fn(async () => text(JSON.stringify(goodAnswer)));
    const r = await explainOrFallback({
      question: "x".repeat(301),
      context,
      primary: openRouter(clientFrom(generate)),
    });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "invalid-question" });
    expect(generate).not.toHaveBeenCalled();
  });

  it(`times out after ${ASK_TIMEOUT_MS} ms, aborts the request, and falls back`, async () => {
    expect(ASK_TIMEOUT_MS).toBe(30_000);
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    // A client that ignores the signal and never settles: Promise.race must still end it.
    const client = clientFrom((request) => {
      seen = request.signal;
      return new Promise<AiResponse>(() => {});
    });
    const pending = explainOrFallback({ question: QUESTION, context, primary: openRouter(client) });
    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS - 1);
    expect(seen?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ source: "built-in", fallbackReason: "timeout" });
    expect(seen?.aborted).toBe(true);
  });

  it("clears the timer after a fast answer", async () => {
    vi.useFakeTimers();
    const client = clientFrom(async () => text(JSON.stringify(goodAnswer)));
    await expect(
      explainOrFallback({ question: QUESTION, context, primary: openRouter(client) }),
    ).resolves.toMatchObject({
      source: "openrouter",
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("logs only the fallback reason, never the question or the error text", async () => {
    const client = clientFrom(async () => {
      throw new Error(`upstream echoed: ${QUESTION}`);
    });
    await explainOrFallback({ question: QUESTION, context, primary: openRouter(client) });
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain("error");
    expect(logged).not.toContain(QUESTION);
  });
});

describe("explainOrFallback with a backup — OpenRouter first, then Gemini, then built-in", () => {
  const busy = () =>
    clientFrom(async () => {
      throw Object.assign(new Error("Provider returned error: high demand"), { status: 503 });
    });
  const answering = (answer = goodAnswer) => clientFrom(vi.fn(async () => text(JSON.stringify(answer))));
  const hanging = (onSignal: (s: AbortSignal) => void) =>
    clientFrom((request) => {
      onSignal(request.signal);
      return new Promise<AiResponse>(() => {});
    });

  it("doesn't call the backup when the primary answers", async () => {
    const backup = answering();
    const r = await explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(answering()),
      backup: gemini(backup),
    });
    expect(r).toEqual({ source: "openrouter", ...goodAnswer });
    expect(backup.generate).not.toHaveBeenCalled();
  });

  it("answers with the backup, labelled as the backup, when the primary is busy", async () => {
    const backupAnswer = { answer: "In 6–10 days.", numbersUsed: [{ label: "Range", value: "6–10 days" }] };
    const r = await explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(busy()),
      backup: gemini(answering(backupAnswer)),
    });
    expect(r).toEqual({ source: "gemini", ...backupAnswer });
  });

  it("answers with the backup when there is no primary key", async () => {
    const r = await explainOrFallback({ question: QUESTION, context, primary: null, backup: gemini(answering()) });
    expect(r).toEqual({ source: "gemini", ...goodAnswer });
  });

  it("answers with the backup when the primary's JSON is invalid", async () => {
    const bad = clientFrom(async () => text(JSON.stringify({ answer: "", numbersUsed: [] })));
    const r = await explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(bad),
      backup: gemini(answering()),
    });
    expect(r).toEqual({ source: "gemini", ...goodAnswer });
  });

  it("falls back to built-in with the backup's reason when both fail", async () => {
    const backup = clientFrom(async () => {
      throw new ApiError({ message: "Resource exhausted", status: 429 });
    });
    const r = await explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(busy()),
      backup: gemini(backup),
    });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "rate-limited" });
  });

  it("falls back with no-key when neither key is set", async () => {
    const r = await explainOrFallback({ question: QUESTION, context, primary: null, backup: null });
    expect(r).toMatchObject({ source: "built-in", fallbackReason: "no-key" });
  });

  it(`gives the primary ${PRIMARY_SHARE_MS} ms, the backup the rest, and stops at ${ASK_TIMEOUT_MS} ms in all`, async () => {
    expect(PRIMARY_SHARE_MS).toBe(20_000);
    vi.useFakeTimers();
    let primarySignal: AbortSignal | undefined;
    let backupSignal: AbortSignal | undefined;
    const pending = explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(hanging((s) => (primarySignal = s))),
      backup: gemini(hanging((s) => (backupSignal = s))),
    });
    await vi.advanceTimersByTimeAsync(PRIMARY_SHARE_MS - 1);
    expect(backupSignal).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(primarySignal?.aborted).toBe(true);
    expect(backupSignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS - PRIMARY_SHARE_MS - 1);
    expect(backupSignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ source: "built-in", fallbackReason: "timeout" });
    expect(backupSignal?.aborted).toBe(true);
  });

  it("gives the backup all the time the primary didn't use", async () => {
    vi.useFakeTimers();
    let backupSignal: AbortSignal | undefined;
    const pending = explainOrFallback({
      question: QUESTION,
      context,
      primary: openRouter(busy()),
      backup: gemini(hanging((s) => (backupSignal = s))),
    });
    await vi.advanceTimersByTimeAsync(ASK_TIMEOUT_MS - 1);
    expect(backupSignal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ source: "built-in", fallbackReason: "timeout" });
  });

  it("logs each provider's reason only, never the question or error text", async () => {
    const backup = clientFrom(async () => {
      throw new Error(`upstream echoed: ${QUESTION}`);
    });
    await explainOrFallback({ question: QUESTION, context, primary: openRouter(busy()), backup: gemini(backup) });
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain("openrouter");
    expect(logged).not.toContain(QUESTION);
    expect(logged).not.toContain("high demand");
  });
});
