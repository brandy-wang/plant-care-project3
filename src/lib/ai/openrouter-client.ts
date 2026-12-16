import type { AiClient, AiContent, AiFunctionCall, AiRequest, AiResponse } from "./ai-client";
import { AiOutputError } from "./explainer";

/**
 * Backup explainer when Gemini is busy: a free OpenRouter model, called through OpenRouter's OpenAI-style
 * chat completions API with plain fetch (no SDK). Muse Ember answered scripts/openrouter-smoke.mjs with a
 * correct tool call in 4–6 s while Gemini's free tier returned 503s.
 */
export const OPENROUTER_DEFAULT_MODEL = "meta/muse-ember-1.1:free";

const API_URL = "https://openrouter.ai/api/v1/chat/completions";

/** Carries the HTTP (or OpenRouter error) status, so explainOrFallback reads a 429 as rate limited. */
export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "OpenRouterError";
  }
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type ChatResponse = {
  choices?: { message?: { content?: string | null; tool_calls?: Partial<ToolCall>[] } }[];
  error?: { code?: number; message?: string };
};

/** Our provider-neutral history (shaped like Gemini's Content[]) as chat messages. */
function toChatMessages(systemInstruction: string, contents: AiContent[]): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: "system", content: systemInstruction }];
  for (const { role, parts = [] } of contents) {
    const text = parts
      .filter((p) => p.text !== undefined && !p.thought)
      .map((p) => p.text)
      .join("");
    if (role === "model") {
      const toolCalls = parts.flatMap(({ functionCall: c }) =>
        c
          ? [
              {
                id: c.id ?? "",
                type: "function" as const,
                function: { name: c.name ?? "", arguments: JSON.stringify(c.args ?? {}) },
              },
            ]
          : [],
      );
      messages.push({
        role: "assistant",
        content: text || null,
        ...(toolCalls.length > 0 && { tool_calls: toolCalls }),
      });
      continue;
    }
    if (text) messages.push({ role: "user", content: text });
    for (const { functionResponse: r } of parts) {
      if (r) messages.push({ role: "tool", tool_call_id: r.id ?? "", content: JSON.stringify(r.response ?? {}) });
    }
  }
  return messages;
}

/**
 * Tool arguments as an object, or `undefined` when they aren't a JSON object: the tool then rejects them and
 * the model sees that error on the next round, instead of the whole answer failing.
 */
function parseArgs(json: string | undefined): Record<string, unknown> | undefined {
  try {
    const args: unknown = JSON.parse(json || "{}");
    if (typeof args === "object" && args !== null && !Array.isArray(args)) return args as Record<string, unknown>;
  } catch {
    // fall through
  }
  return undefined;
}

export function openRouterClientFromFetch(
  fetchFn: FetchLike,
  apiKey: string,
  model: string = OPENROUTER_DEFAULT_MODEL,
): AiClient {
  return {
    async generate(request: AiRequest): Promise<AiResponse> {
      const res = await fetchFn(API_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "Plantcast" },
        body: JSON.stringify({
          model,
          messages: toChatMessages(request.systemInstruction, request.contents),
          tools: request.tools.map((t) => ({
            type: "function",
            function: { name: t.name, description: t.description, parameters: t.parametersJsonSchema },
          })),
          tool_choice: request.allowToolCalls ? "auto" : "none",
          response_format: {
            type: "json_schema",
            json_schema: { name: "plant_answer", strict: true, schema: request.responseJsonSchema },
          },
          // Only route to providers that honour tools and the response format.
          provider: { require_parameters: true },
        }),
        signal: request.signal,
      });
      const body = (await res.json().catch(() => ({}))) as ChatResponse;
      // No upstream error text in the message: explainOrFallback logs only a reason anyway (A09).
      if (!res.ok || body.error) throw new OpenRouterError("OpenRouter request failed", body.error?.code ?? res.status);
      const message = body.choices?.[0]?.message;
      if (!message) throw new AiOutputError("OpenRouter returned no message");

      // Some providers omit ids; ours must be unique across rounds, because the history carries every round.
      const functionCalls: AiFunctionCall[] = (message.tool_calls ?? []).map((c) => ({
        id: c.id || `call_${crypto.randomUUID()}`,
        name: c.function?.name,
        args: parseArgs(c.function?.arguments),
      }));
      // Some models wrap JSON in a ```json fence even in JSON mode.
      const text = message.content?.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "") ?? undefined;
      return {
        content: {
          role: "model",
          parts: [...(text ? [{ text }] : []), ...functionCalls.map((functionCall) => ({ functionCall }))],
        },
        functionCalls,
        text,
      };
    },
  };
}

/** Real OpenRouter client (server-only: the key must never reach the browser). */
export function createOpenRouterClient(apiKey: string, model?: string): AiClient {
  if (typeof window !== "undefined") throw new Error("createOpenRouterClient is server-only");
  return openRouterClientFromFetch(fetch, apiKey, model || OPENROUTER_DEFAULT_MODEL);
}
