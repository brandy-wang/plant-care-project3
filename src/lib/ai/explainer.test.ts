import { describe, expect, it } from "vitest";
import type { AiClient, AiContent, AiRequest, AiResponse } from "./ai-client";
import { AiOutputError, askPlant, MAX_TOOL_ROUNDS, SYSTEM_INSTRUCTION } from "./explainer";
import { toPlantContext } from "./plant-context";

const context = toPlantContext({
  speciesCommonName: "Golden pothos",
  plant: { potDiameterCm: 15, soil: "standard", preference: "average" },
  env: { tempC: 22, rhPct: 50, dli: 5 },
  now: new Date("2026-12-14T12:00:00Z"),
  careEvents: [],
});

const goodAnswer = {
  answer: "Your pothos should need water in 9–13 days because the air is fairly dry.",
  numbersUsed: [{ label: "Watering range", value: "9–13 days" }],
};

type Seen = Omit<AiRequest, "signal" | "contents"> & { contents: AiContent[]; signal: AbortSignal };

/** Replays scripted responses and records every request (contents deep-copied at call time). */
function fakeClient(responses: AiResponse[] | ((round: number) => AiResponse)) {
  const requests: Seen[] = [];
  const client: AiClient = {
    async generate(request) {
      requests.push({ ...request, contents: structuredClone(request.contents) });
      const round = requests.length - 1;
      const next = typeof responses === "function" ? responses(round) : responses[round];
      if (!next) throw new Error("fake client: no scripted response");
      return next;
    },
  };
  return { client, requests };
}

const textResponse = (text: string): AiResponse => ({
  content: { role: "model", parts: [{ text }] },
  functionCalls: [],
  text,
});

const callResponse = (calls: Array<{ id: string; name: string; args: Record<string, unknown> }>): AiResponse => ({
  content: {
    role: "model",
    parts: calls.map((c, i) => ({ functionCall: c, ...(i === 0 ? { thoughtSignature: "sig-abc" } : {}) })),
  },
  functionCalls: calls,
});

const signal = new AbortController().signal;
const ask = (client: AiClient, question = "Why water so soon?") => askPlant({ question, context, client, signal });

describe("askPlant — Gemini answers from the plant's own numbers", () => {
  it("returns the validated JSON answer", async () => {
    const { client } = fakeClient([textResponse(JSON.stringify(goodAnswer))]);
    await expect(ask(client)).resolves.toEqual(goodAnswer);
  });

  it("sends the system rules, the trimmed question, the context JSON, both tools and the JSON schema", async () => {
    const { client, requests } = fakeClient([textResponse(JSON.stringify(goodAnswer))]);
    await ask(client, "   Why water so soon?   ");
    const [req] = requests;
    expect(req.systemInstruction).toBe(SYSTEM_INSTRUCTION);
    expect(req.tools.map((t) => t.name)).toEqual(["predict_watering", "what_if"]);
    expect(req.allowToolCalls).toBe(true);
    expect(req.signal).toBe(signal);
    expect(req.responseJsonSchema).toMatchObject({ type: "object", required: ["answer", "numbersUsed"] });
    expect(req.contents).toHaveLength(1);
    const prompt = req.contents[0].parts!.map((p) => p.text).join("\n");
    expect(req.contents[0].role).toBe("user");
    expect(prompt).toContain(JSON.stringify(context));
    expect(prompt).toContain("Question: Why water so soon?\n");
    expect(prompt).not.toContain("   Why");
  });

  it("system instruction: only given numbers and tool results, no invented dates, say when unsure, ≤ 120 words", () => {
    expect(SYSTEM_INSTRUCTION).toMatch(/only/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/tool results/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/never invent care dates/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/not sure|unsure/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/plain language/i);
    expect(SYSTEM_INSTRUCTION).toMatch(/120 words/);
  });

  it("runs requested tools and replies with function responses, keeping the model turn verbatim", async () => {
    const call = { id: "c1", name: "what_if", args: { change: "humidity", value: 30 } };
    const { client, requests } = fakeClient([callResponse([call]), textResponse(JSON.stringify(goodAnswer))]);
    await expect(ask(client)).resolves.toEqual(goodAnswer);

    expect(requests).toHaveLength(2);
    const history = requests[1].contents;
    expect(history).toHaveLength(3);
    expect(history[1]).toEqual(callResponse([call]).content);
    expect(history[1].parts![0].thoughtSignature).toBe("sig-abc");
    expect(history[2].role).toBe("user");
    const fr = history[2].parts![0].functionResponse!;
    expect(fr.id).toBe("c1");
    expect(fr.name).toBe("what_if");
    expect(fr.response).toHaveProperty("output.after");
  });

  it("answers several tool calls from one turn in one reply", async () => {
    const calls = [
      {
        id: "a",
        name: "predict_watering",
        args: { potDiameterCm: 15, soil: "standard", preference: "average", tempC: 22, rhPct: 50, dli: 5 },
      },
      { id: "b", name: "nope", args: {} },
    ];
    const { client, requests } = fakeClient([callResponse(calls), textResponse(JSON.stringify(goodAnswer))]);
    await ask(client);
    const parts = requests[1].contents[2].parts!;
    expect(parts.map((p) => p.functionResponse!.id)).toEqual(["a", "b"]);
    expect(parts[0].functionResponse!.response).toEqual({ output: context.prediction });
    expect(parts[1].functionResponse!.response).toHaveProperty("error");
  });

  it(`allows at most ${MAX_TOOL_ROUNDS} tool rounds, then forces an answer`, async () => {
    const call = { id: "x", name: "predict_watering", args: {} };
    const { client, requests } = fakeClient((round) =>
      round < MAX_TOOL_ROUNDS ? callResponse([call]) : textResponse(JSON.stringify(goodAnswer)),
    );
    await expect(ask(client)).resolves.toEqual(goodAnswer);
    expect(MAX_TOOL_ROUNDS).toBe(3);
    expect(requests.map((r) => r.allowToolCalls)).toEqual([true, true, true, false]);
  });

  it("fails if the model still calls a tool after the last round", async () => {
    const call = { id: "x", name: "predict_watering", args: {} };
    const { client, requests } = fakeClient(() => callResponse([call]));
    await expect(ask(client)).rejects.toBeInstanceOf(AiOutputError);
    expect(requests).toHaveLength(MAX_TOOL_ROUNDS + 1);
  });

  it.each([
    ["not JSON", "Water it soon!"],
    ["no text", ""],
    ["missing numbersUsed", JSON.stringify({ answer: "Soon." })],
    ["answer over 900 chars", JSON.stringify({ ...goodAnswer, answer: "a".repeat(901) })],
    ["empty answer", JSON.stringify({ ...goodAnswer, answer: "  " })],
    ["bad numbersUsed item", JSON.stringify({ ...goodAnswer, numbersUsed: [{ label: "x", value: 3 }] })],
  ])("rejects output that fails validation: %s", async (_name, text) => {
    const { client } = fakeClient([textResponse(text)]);
    await expect(ask(client)).rejects.toBeInstanceOf(AiOutputError);
  });

  it("works without a signal (askPlant({ question, context, client }))", async () => {
    const { client, requests } = fakeClient([textResponse(JSON.stringify(goodAnswer))]);
    await expect(askPlant({ question: "Why?", context, client })).resolves.toEqual(goodAnswer);
    expect(requests[0].signal.aborted).toBe(false);
  });

  it("accepts an answer of exactly 900 chars", async () => {
    const long = { ...goodAnswer, answer: "a".repeat(900) };
    const { client } = fakeClient([textResponse(JSON.stringify(long))]);
    await expect(ask(client)).resolves.toEqual(long);
  });

  it("rejects an empty or over-300-char question before calling Gemini", async () => {
    const { client, requests } = fakeClient([textResponse(JSON.stringify(goodAnswer))]);
    await expect(ask(client, "   ")).rejects.toThrow();
    await expect(ask(client, "x".repeat(301))).rejects.toThrow();
    expect(requests).toHaveLength(0);
    await expect(ask(client, "x".repeat(300))).resolves.toEqual(goodAnswer);
  });
});
