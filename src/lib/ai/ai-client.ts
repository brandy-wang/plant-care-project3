/**
 * The minimal slice of `@google/genai` the explainer needs. The real adapter is `createGeminiClient`
 * (server-only); tests pass a fake. Shapes mirror the SDK's `Content` / `Part` / `FunctionCall`, so the
 * model's turn can be appended to the history verbatim (it may carry a `thoughtSignature`).
 */
export type AiFunctionCall = { id?: string; name?: string; args?: Record<string, unknown> };

export type AiPart = {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  functionCall?: AiFunctionCall;
  functionResponse?: { id?: string; name?: string; response?: Record<string, unknown> };
};

export type AiContent = { role?: string; parts?: AiPart[] };

export type AiToolDeclaration = { name: string; description: string; parametersJsonSchema: unknown };

export type AiRequest = {
  systemInstruction: string;
  contents: AiContent[];
  tools: AiToolDeclaration[];
  /** False on the last round: the model must answer instead of calling another tool. */
  allowToolCalls: boolean;
  responseJsonSchema: unknown;
  signal: AbortSignal;
};

export type AiResponse = {
  /** The model's turn, exactly as returned, for the next request's history. */
  content?: AiContent;
  functionCalls: AiFunctionCall[];
  text?: string;
};

export interface AiClient {
  generate(request: AiRequest): Promise<AiResponse>;
}
