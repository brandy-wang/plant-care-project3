import { describe, expect, it } from "vitest";
import {
  FunctionCallingConfigMode,
  GenerateContentResponse,
  ThinkingLevel,
  type GenerateContentParameters,
} from "@google/genai";
import type { AiRequest } from "./ai-client";
import { GEMINI_MODEL, geminiClientFromModels } from "./gemini-client";

function fakeModels(candidateParts: GenerateContentResponse["candidates"]) {
  const calls: GenerateContentParameters[] = [];
  return {
    calls,
    models: {
      async generateContent(params: GenerateContentParameters) {
        calls.push(params);
        const response = new GenerateContentResponse();
        response.candidates = candidateParts;
        return response;
      },
    },
  };
}

const request = (overrides: Partial<AiRequest> = {}): AiRequest => ({
  systemInstruction: "rules",
  contents: [{ role: "user", parts: [{ text: "hi" }] }],
  tools: [{ name: "predict_watering", description: "d", parametersJsonSchema: { type: "object" } }],
  allowToolCalls: true,
  responseJsonSchema: { type: "object" },
  signal: new AbortController().signal,
  ...overrides,
});

describe("geminiClientFromModels — adapts @google/genai to AiClient", () => {
  it("uses gemini-4-hydrogen", () => {
    expect(GEMINI_MODEL).toBe("gemini-4-hydrogen");
  });

  it("maps the request onto generateContent", async () => {
    const { models, calls } = fakeModels([{ content: { role: "model", parts: [{ text: "{}" }] } }]);
    const req = request();
    await geminiClientFromModels(models).generate(req);
    const [p] = calls;
    expect(p.model).toBe(GEMINI_MODEL);
    expect(p.contents).toEqual(req.contents);
    expect(p.config?.systemInstruction).toBe("rules");
    expect(p.config?.tools).toEqual([{ functionDeclarations: req.tools }]);
    expect(p.config?.toolConfig?.functionCallingConfig?.mode).toBe(FunctionCallingConfigMode.AUTO);
    expect(p.config?.responseMimeType).toBe("application/json");
    expect(p.config?.responseJsonSchema).toEqual({ type: "object" });
    expect(p.config?.abortSignal).toBe(req.signal);
    expect(p.config?.thinkingConfig?.thinkingLevel).toBe(ThinkingLevel.LOW);
    expect(p.config?.automaticFunctionCalling?.disable).toBe(true);
  });

  it("forbids tool calls on the last round", async () => {
    const { models, calls } = fakeModels([{ content: { role: "model", parts: [{ text: "{}" }] } }]);
    await geminiClientFromModels(models).generate(request({ allowToolCalls: false }));
    expect(calls[0].config?.toolConfig?.functionCallingConfig?.mode).toBe(FunctionCallingConfigMode.NONE);
  });

  it("returns the model turn verbatim, its function calls and its text", async () => {
    const content = {
      role: "model",
      parts: [
        { functionCall: { id: "c1", name: "what_if", args: { change: "dli", value: 8 } }, thoughtSignature: "s" },
      ],
    };
    const { models } = fakeModels([{ content }]);
    const r = await geminiClientFromModels(models).generate(request());
    expect(r.content).toEqual(content);
    expect(r.functionCalls).toEqual([{ id: "c1", name: "what_if", args: { change: "dli", value: 8 } }]);

    const text = fakeModels([{ content: { role: "model", parts: [{ text: '{"answer":"ok"}' }] } }]);
    const t = await geminiClientFromModels(text.models).generate(request());
    expect(t.text).toBe('{"answer":"ok"}');
    expect(t.functionCalls).toEqual([]);
  });
});
