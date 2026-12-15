import { describe, expect, it } from "vitest";
import type { AiRequest } from "./ai-client";
import { AiOutputError } from "./explainer";
import { OPENROUTER_DEFAULT_MODEL, openRouterClientFromFetch, OpenRouterError } from "./openrouter-client";

type Sent = { url: string; init: RequestInit; body: Record<string, unknown> };

/** A fetch that records each request and answers with the given JSON bodies in turn. */
function fakeFetch(...replies: { status?: number; body: unknown }[]) {
  const sent: Sent[] = [];
  const fetchFn = async (url: string, init: RequestInit) => {
    sent.push({ url, init, body: JSON.parse(String(init.body)) });
    const reply = replies[sent.length - 1] ?? replies[replies.length - 1];
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });
  };
  return { sent, fetchFn };
}

const chat = (message: Record<string, unknown>) => ({ choices: [{ message: { role: "assistant", ...message } }] });

const request = (overrides: Partial<AiRequest> = {}): AiRequest => ({
  systemInstruction: "rules",
  contents: [{ role: "user", parts: [{ text: "Plant data… Question: why?" }] }],
  tools: [{ name: "what_if", description: "d", parametersJsonSchema: { type: "object" } }],
  allowToolCalls: true,
  responseJsonSchema: { type: "object", properties: { answer: { type: "string" } } },
  signal: new AbortController().signal,
  ...overrides,
});

describe("openRouterClientFromFetch — adapts OpenRouter chat completions to AiClient", () => {
  it("defaults to the free Muse Ember model that passed the smoke test", () => {
    expect(OPENROUTER_DEFAULT_MODEL).toBe("meta/muse-ember-1.1:free");
  });

  it("sends the model, system and user messages, tools, strict JSON schema, key and signal", async () => {
    const { sent, fetchFn } = fakeFetch({ body: chat({ content: '{"answer":"x"}' }) });
    const req = request();
    await openRouterClientFromFetch(fetchFn, "test-key").generate(req);

    expect(sent).toHaveLength(1);
    const [{ url, init, body }] = sent;
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    expect(init.signal).toBe(req.signal);
    expect(body).toMatchObject({
      model: OPENROUTER_DEFAULT_MODEL,
      messages: [
        { role: "system", content: "rules" },
        { role: "user", content: "Plant data… Question: why?" },
      ],
      tools: [{ type: "function", function: { name: "what_if", description: "d", parameters: { type: "object" } } }],
      tool_choice: "auto",
      response_format: {
        type: "json_schema",
        json_schema: { name: "plant_answer", strict: true, schema: req.responseJsonSchema },
      },
      // Only route to providers that honour tools and the response format.
      provider: { require_parameters: true },
    });
  });

  it("uses another model when given one", async () => {
    const { sent, fetchFn } = fakeFetch({ body: chat({ content: "{}" }) });
    await openRouterClientFromFetch(fetchFn, "k", "z-ai/glm-5.3:free").generate(request());
    expect(sent[0].body.model).toBe("z-ai/glm-5.3:free");
  });

  it("forbids tool calls on the last round", async () => {
    const { sent, fetchFn } = fakeFetch({ body: chat({ content: "{}" }) });
    await openRouterClientFromFetch(fetchFn, "k").generate(request({ allowToolCalls: false }));
    expect(sent[0].body.tool_choice).toBe("none");
  });

  it("returns the answer text, without a ```json fence", async () => {
    const { fetchFn } = fakeFetch({ body: chat({ content: '```json\n{"answer":"x"}\n```' }) });
    const r = await openRouterClientFromFetch(fetchFn, "k").generate(request());
    expect(r.text).toBe('{"answer":"x"}');
    expect(r.functionCalls).toEqual([]);
  });

  it("maps tool calls to functionCalls with parsed arguments and a model turn", async () => {
    const { fetchFn } = fakeFetch({
      body: chat({
        content: null,
        tool_calls: [
          {
            id: "call_1",
            type: "function",
            function: { name: "what_if", arguments: '{"change":"humidity","value":30}' },
          },
        ],
      }),
    });
    const r = await openRouterClientFromFetch(fetchFn, "k").generate(request());
    const call = { id: "call_1", name: "what_if", args: { change: "humidity", value: 30 } };
    expect(r.functionCalls).toEqual([call]);
    expect(r.content).toEqual({ role: "model", parts: [{ functionCall: call }] });
  });

  it("gives tool calls without an id one that never repeats, even across rounds", async () => {
    const { fetchFn } = fakeFetch({
      body: chat({
        tool_calls: [
          { type: "function", function: { name: "what_if", arguments: "{}" } },
          { id: "", type: "function", function: { name: "what_if", arguments: "{}" } },
        ],
      }),
    });
    const client = openRouterClientFromFetch(fetchFn, "k");
    const ids = [
      ...(await client.generate(request())).functionCalls,
      ...(await client.generate(request())).functionCalls,
    ].map((c) => c.id);
    expect(ids.every((id) => typeof id === "string" && id.startsWith("call_"))).toBe(true);
    expect(new Set(ids).size).toBe(4);
  });

  it("passes tool arguments that aren't a JSON object on as missing, so the tool reports the error to the model", async () => {
    const { fetchFn } = fakeFetch({
      body: chat({ tool_calls: [{ id: "c", type: "function", function: { name: "what_if", arguments: "{oops" } }] }),
    });
    const r = await openRouterClientFromFetch(fetchFn, "k").generate(request());
    expect(r.functionCalls).toEqual([{ id: "c", name: "what_if", args: undefined }]);
  });

  it("sends the tool loop history as assistant tool_calls and tool messages", async () => {
    const { sent, fetchFn } = fakeFetch({ body: chat({ content: "{}" }) });
    const call = { id: "call_1", name: "what_if", args: { change: "humidity", value: 30 } };
    await openRouterClientFromFetch(fetchFn, "k").generate(
      request({
        contents: [
          { role: "user", parts: [{ text: "Question" }] },
          { role: "model", parts: [{ text: "thinking", thought: true }, { functionCall: call }] },
          { role: "user", parts: [{ functionResponse: { id: "call_1", name: "what_if", response: { output: 1 } } }] },
        ],
      }),
    );
    expect(sent[0].body.messages).toEqual([
      { role: "system", content: "rules" },
      { role: "user", content: "Question" },
      {
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: "call_1",
            type: "function",
            function: { name: "what_if", arguments: '{"change":"humidity","value":30}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call_1", content: '{"output":1}' },
    ]);
  });

  it("throws an error carrying the HTTP status (429 → rate limited)", async () => {
    const { fetchFn } = fakeFetch({ status: 429, body: { error: { code: 429, message: "Provider returned error" } } });
    await expect(openRouterClientFromFetch(fetchFn, "k").generate(request())).rejects.toMatchObject({ status: 429 });
  });

  it("throws when a 200 response carries an error", async () => {
    const { fetchFn } = fakeFetch({ body: { error: { code: 502, message: "upstream" } } });
    await expect(openRouterClientFromFetch(fetchFn, "k").generate(request())).rejects.toMatchObject({ status: 502 });
  });

  it("throws invalid output when there is no message", async () => {
    const { fetchFn } = fakeFetch({ body: { choices: [] } });
    await expect(openRouterClientFromFetch(fetchFn, "k").generate(request())).rejects.toThrow(AiOutputError);
  });

  it("never puts the upstream error text in the thrown message", async () => {
    const { fetchFn } = fakeFetch({
      status: 502,
      body: { error: { code: 502, message: "upstream said: secret-ish" } },
    });
    const err = await openRouterClientFromFetch(fetchFn, "k")
      .generate(request())
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(OpenRouterError);
    expect((err as Error).message).not.toContain("upstream said");
  });
});
