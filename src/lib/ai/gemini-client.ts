// SERVER-ONLY: import this only from route handlers / server actions. The API key must never reach the browser
// (no NEXT_PUBLIC_ prefix); the route reads process.env.GEMINI_API_KEY and passes it in.
import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";
import type { AiClient } from "./ai-client";

/** Free-tier model chosen in docs/research/llm-sdk.md. */
export const GEMINI_MODEL = "gemini-4-hydrogen";

type ModelsLike = { generateContent(params: GenerateContentParameters): Promise<GenerateContentResponse> };

/** Adapt the SDK's stateless `models.generateContent` to our AiClient (tests pass a fake `models`). */
export function geminiClientFromModels(models: ModelsLike): AiClient {
  return {
    async generate(request) {
      const response = await models.generateContent({
        model: GEMINI_MODEL,
        contents: request.contents,
        config: {
          systemInstruction: request.systemInstruction,
          tools: [{ functionDeclarations: request.tools }],
          toolConfig: {
            functionCallingConfig: {
              mode: request.allowToolCalls ? FunctionCallingConfigMode.AUTO : FunctionCallingConfigMode.NONE,
            },
          },
          // We run the tool loop ourselves (bounded, zod-checked), never the SDK's automatic calling.
          automaticFunctionCalling: { disable: true },
          responseMimeType: "application/json",
          responseJsonSchema: request.responseJsonSchema,
          // Rephrasing a few numbers needs little reasoning; thinking tokens count against the free quota.
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: request.signal,
        },
      });
      return {
        content: response.candidates?.[0]?.content,
        functionCalls: (response.functionCalls ?? []).map(({ id, name, args }) => ({ id, name, args })),
        text: response.text,
      };
    },
  };
}

/** Real Gemini client. One attempt per request: a 429 or error falls back instead of retrying. */
export function createGeminiClient(apiKey: string): AiClient {
  if (typeof window !== "undefined") throw new Error("createGeminiClient is server-only");
  const ai = new GoogleGenAI({ apiKey, httpOptions: { retryOptions: { attempts: 1 } } });
  return geminiClientFromModels(ai.models);
}
