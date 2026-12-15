#!/usr/bin/env node
/**
 * One-off smoke test for the optional Gemini explainer (#31): does GEMINI_API_KEY work with
 * gemini-4-hydrogen, function calling and JSON output, the way src/lib/ai/gemini-client.ts calls it?
 *
 * Usage (the key comes from the environment only, e.g. from your untracked .env.local):
 *   set -a && . ./.env.local && set +a && node scripts/gemini-smoke.mjs [--ping] [--max-calls=N]
 *     --ping         only fetch the model's metadata (no generation, no plant data): checks key and access
 *     --max-calls=N  stop after N generateContent requests (default 5; one question uses 1–4)
 *     --model=NAME   try another model id (default: the app's model)
 *
 * Plain Node, no TS build: the sample pothos context, the model port for the two tools and the schemas
 * come from ./smoke-fixture.mjs, and the request config matches the app. Sends sample plant data only.
 * Prints only the answer and numbersUsed (never the key), and makes at most MAX_CALLS API requests. Exit code 0 = Gemini answered with valid JSON.
 */
import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel } from "@google/genai";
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

const modelArg = process.argv.find((a) => a.startsWith("--model="));
const MODEL = modelArg ? modelArg.slice("--model=".length) : "gemini-4-hydrogen";
const MAX_TOOL_ROUNDS = 3;
// Default budget per run; lower it with --max-calls=N when an approved total is nearly spent.
const maxCallsArg = process.argv.find((a) => a.startsWith("--max-calls="));
const MAX_CALLS = maxCallsArg ? Math.max(1, Number(maxCallsArg.split("=")[1]) || 1) : 5;
// Generous per-call limit so the script measures latency; the app itself gives the whole loop 20 s (ASK_TIMEOUT_MS).
const CALL_TIMEOUT_MS = 60_000;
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

async function main() {
  // Guard the port: it must reproduce the app's own prediction for the sample before we spend a call.
  if (JSON.stringify(predict(base)) !== JSON.stringify(CONTEXT.prediction)) {
    console.error("Model port disagrees with src/lib/model for the sample pothos; fix the script first.");
    process.exit(3);
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY is not set; the app would use the built-in explanation.");
    process.exit(2);
  }
  const redact = (text) => String(text).split(apiKey).join("[redacted]");
  const ai = new GoogleGenAI({ apiKey, httpOptions: { retryOptions: { attempts: 1 } } });

  if (process.argv.includes("--ping")) {
    // Generates nothing and sends no plant data: checks key, endpoint and model access only.
    const t = Date.now();
    try {
      const model = await ai.models.get({ model: MODEL, config: { abortSignal: AbortSignal.timeout(15_000) } });
      console.log(`ping ok: ${model.name} (${Date.now() - t} ms)`);
      return;
    } catch (err) {
      console.error(`ping FAILED after ${Date.now() - t} ms`);
      console.error(`${err?.name ?? "Error"}${err?.status ? ` (HTTP ${err.status})` : ""}: ${redact(err?.message)}`);
      process.exit(1);
    }
  }
  const contents = [
    { role: "user", parts: [{ text: `Plant data (JSON):\n${JSON.stringify(CONTEXT)}\n\nQuestion: ${QUESTION}\n` }] },
  ];
  const started = Date.now();
  let calls = 0;

  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      if (calls >= MAX_CALLS) throw new Error(`Stopped: reached the ${MAX_CALLS}-call budget`);
      const allowToolCalls = round < MAX_TOOL_ROUNDS;
      calls++;
      const callStarted = Date.now();
      const response = await ai.models.generateContent({
        model: MODEL,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: TOOLS }],
          toolConfig: {
            functionCallingConfig: {
              mode: allowToolCalls ? FunctionCallingConfigMode.AUTO : FunctionCallingConfigMode.NONE,
            },
          },
          automaticFunctionCalling: { disable: true },
          responseMimeType: "application/json",
          responseJsonSchema: ANSWER_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
        },
      });
      const functionCalls = response.functionCalls ?? [];
      const names = functionCalls.map((c) => c.name).join(", ") || "none";
      console.log(`call ${calls}: ${Date.now() - callStarted} ms, tool calls: ${names}`);
      if (functionCalls.length === 0) {
        const parsed = JSON.parse(response.text ?? "");
        if (typeof parsed.answer !== "string" || parsed.answer.length > 900 || !Array.isArray(parsed.numbersUsed)) {
          throw new Error("Gemini JSON does not match { answer, numbersUsed }");
        }
        console.log("answer:", parsed.answer);
        console.log("numbersUsed:", JSON.stringify(parsed.numbersUsed, null, 2));
        console.log(`(${calls} API call(s), tool names: ${toolLog.join(", ") || "none"}, ${Date.now() - started} ms)`);
        return;
      }
      if (!allowToolCalls) throw new Error("Gemini still calling tools after the last round");
      for (const c of functionCalls) toolLog.push(c.name);
      contents.push(response.candidates[0].content, {
        role: "user",
        parts: functionCalls.map((c) => ({
          functionResponse: { id: c.id, name: c.name, response: runTool(c.name, c.args) },
        })),
      });
    }
  } catch (err) {
    console.error(`FAILED after ${calls} API call(s), ${Date.now() - started} ms`);
    console.error(`${err?.name ?? "Error"}${err?.status ? ` (HTTP ${err.status})` : ""}: ${redact(err?.message)}`);
    process.exit(1);
  }
}

const toolLog = [];
await main();
