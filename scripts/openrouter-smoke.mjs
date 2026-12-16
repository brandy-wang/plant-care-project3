#!/usr/bin/env node
/**
 * One-off smoke test: could an OpenRouter model stand in for Gemini in the Ask feature? Sends the same
 * request as gemini-smoke.mjs (sample pothos, the two tools, the { answer, numbersUsed } JSON) through
 * OpenRouter's OpenAI-style chat completions API, and reports latency, tool calls and the answer.
 *
 * Usage (the key comes from the environment only):
 *   OPENROUTER_API_KEY=… node scripts/openrouter-smoke.mjs [--list] [--model=ID] [--max-calls=N]
 *     --list         print the free models that support tools (public model list, no key, no calls)
 *     --model=ID     model to try (default z-ai/glm-5.3:free)
 *     --max-calls=N  stop after N chat requests (default 4; one question uses 1–4)
 *
 * Plain Node and fetch, no SDK. Sends sample plant data only. Prints only the answer and numbersUsed
 * (never the key). Exit code 0 = the model answered with valid JSON.
 */
import {
  ANSWER_SCHEMA,
  base,
  CONTEXT,
  predict,
  QUESTION,
  runTool,
  SYSTEM_INSTRUCTION,
  TOOLS,
} from "./smoke-fixture.mjs";

const API = "https://openrouter.ai/api/v1";
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const MODEL = arg("model") ?? "z-ai/glm-5.3:free";
const MAX_CALLS = Math.max(1, Number(arg("max-calls")) || 4);
const MAX_TOOL_ROUNDS = 3;
// Generous per-call limit so the script measures latency; the app gives Gemini's whole loop 20 s.
const CALL_TIMEOUT_MS = 60_000;
const APP_TIMEOUT_MS = 20_000;

async function freeToolModels() {
  const res = await fetch(`${API}/models`, { signal: AbortSignal.timeout(15_000) });
  const { data } = await res.json();
  return data
    .filter((m) => m.id.endsWith(":free") && m.supported_parameters?.includes("tools"))
    .map((m) => ({
      id: m.id,
      jsonSchema: m.supported_parameters.includes("structured_outputs"),
      jsonMode: m.supported_parameters.includes("response_format"),
    }));
}

async function main() {
  if (process.argv.includes("--list")) {
    for (const m of await freeToolModels())
      console.log(`${m.id}  ${m.jsonSchema ? "JSON schema" : m.jsonMode ? "JSON mode" : "prompt-only JSON"}`);
    return;
  }
  if (JSON.stringify(predict(base)) !== JSON.stringify(CONTEXT.prediction)) {
    console.error("Model port disagrees with src/lib/model for the sample pothos; fix the fixture first.");
    process.exit(3);
  }
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    console.error("OPENROUTER_API_KEY is not set.");
    process.exit(2);
  }
  const redact = (text) => String(text).split(apiKey).join("[redacted]");

  // Strict JSON schema where the model supports it, else JSON mode, else the system prompt alone asks for
  // JSON. The answer is checked below either way.
  const info = (await freeToolModels()).find((m) => m.id === MODEL) ?? { jsonSchema: true, jsonMode: true };
  const responseFormat = info.jsonSchema
    ? { type: "json_schema", json_schema: { name: "plant_answer", strict: true, schema: ANSWER_SCHEMA } }
    : info.jsonMode
      ? { type: "json_object" }
      : undefined;
  const tools = TOOLS.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parametersJsonSchema },
  }));
  const messages = [
    { role: "system", content: SYSTEM_INSTRUCTION },
    { role: "user", content: `Plant data (JSON):\n${JSON.stringify(CONTEXT)}\n\nQuestion: ${QUESTION}\n` },
  ];
  const toolLog = [];
  const started = Date.now();
  let calls = 0;

  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      if (calls >= MAX_CALLS) throw new Error(`Stopped: reached the ${MAX_CALLS}-call budget`);
      const allowToolCalls = round < MAX_TOOL_ROUNDS;
      calls++;
      const callStarted = Date.now();
      const res = await fetch(`${API}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Title": "Plantcast smoke test",
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          tools,
          tool_choice: allowToolCalls ? "auto" : "none",
          ...(responseFormat && { response_format: responseFormat }),
          // Only route to providers that honour tools and the response format.
          provider: { require_parameters: true },
        }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body.error) {
        // OpenRouter puts the upstream provider's reason in error.metadata; keep it short.
        const meta = body.error?.metadata;
        const detail = meta ? ` [${meta.provider_name ?? "provider"}: ${String(meta.raw ?? "").slice(0, 200)}]` : "";
        const err = new Error(`${body.error?.message ?? `HTTP ${res.status}`}${detail}`);
        err.status = body.error?.code ?? res.status;
        throw err;
      }
      const message = body.choices?.[0]?.message ?? {};
      const toolCalls = message.tool_calls ?? [];
      const names = toolCalls.map((c) => c.function?.name).join(", ") || "none";
      console.log(`call ${calls}: ${Date.now() - callStarted} ms via ${body.provider ?? "?"}, tool calls: ${names}`);
      if (toolCalls.length === 0) {
        const parsed = JSON.parse(String(message.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, ""));
        if (typeof parsed.answer !== "string" || parsed.answer.length > 900 || !Array.isArray(parsed.numbersUsed)) {
          throw new Error("JSON does not match { answer, numbersUsed }");
        }
        const total = Date.now() - started;
        console.log("answer:", parsed.answer);
        console.log("numbersUsed:", JSON.stringify(parsed.numbersUsed, null, 2));
        console.log(
          `(${calls} call(s), tools: ${toolLog.join(", ") || "none"}, ${total} ms, ` +
            `${total <= APP_TIMEOUT_MS ? "within" : "OVER"} the app's 20 s)`,
        );
        return;
      }
      if (!allowToolCalls) throw new Error("Model still calling tools after the last round");
      messages.push(message);
      for (const c of toolCalls) {
        toolLog.push(c.function.name);
        let args = {};
        try {
          args = JSON.parse(c.function.arguments || "{}");
        } catch {
          args = {};
        }
        messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(runTool(c.function.name, args)) });
      }
    }
  } catch (err) {
    console.error(`FAILED after ${calls} call(s), ${Date.now() - started} ms`);
    console.error(`${err?.name ?? "Error"}${err?.status ? ` (HTTP ${err.status})` : ""}: ${redact(err?.message)}`);
    process.exit(1);
  }
}

await main();
