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
 * Self-contained on purpose (plain Node, no TS build): it inlines the sample pothos context that
 * toPlantContext() produces, a port of the watering model for the two tools, and the same request config
 * as the app. Sends sample plant data only. Prints only the answer and numbersUsed (never the key), and
 * makes at most MAX_CALLS API requests. Exit code 0 = Gemini answered with valid JSON.
 */
import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel } from "@google/genai";

const modelArg = process.argv.find((a) => a.startsWith("--model="));
const MODEL = modelArg ? modelArg.slice("--model=".length) : "gemini-4-hydrogen";
const MAX_TOOL_ROUNDS = 3;
// Default budget per run; lower it with --max-calls=N when an approved total is nearly spent.
const maxCallsArg = process.argv.find((a) => a.startsWith("--max-calls="));
const MAX_CALLS = maxCallsArg ? Math.max(1, Number(maxCallsArg.split("=")[1]) || 1) : 5;
// Generous per-call limit so the script measures latency; the app itself gives the whole loop 20 s (ASK_TIMEOUT_MS).
const CALL_TIMEOUT_MS = 60_000;
const QUESTION = "What if the humidity dropped to 30%? Would I need to water sooner?";

// toPlantContext() for the sample pothos (src/lib/plants/sample-plants.ts), no care log.
const CONTEXT = {
  species: "Golden pothos",
  careCategory: "Average watering",
  wateringPreference: "average",
  pot: { diameterCm: 15, soil: "standard" },
  environment: { tempC: 22, rhPct: 50 },
  light: { dli: 5, dliLow: 2.5, dliHigh: 10 },
  prediction: {
    earliestDays: 9,
    latestDays: 13,
    capped: false,
    factors: { vpdKPa: 1.32, dli: 5, budgetMl: 298, lossMlPerDay: 28, centralDays: 10.7 },
  },
  daysSinceWatered: null,
  recentCareEvents: [],
};

const SYSTEM_INSTRUCTION = [
  "You explain a houseplant watering prediction to its owner.",
  "Answer only from the plant data you are given and from tool results. Use the tools to check what-if questions.",
  "Never invent care dates, numbers, species facts or schedules; the prediction is a range of days, not a date.",
  "If the data and tools cannot answer the question, say you are not sure and suggest checking the soil by hand.",
  "Use plain language, no jargon without a short explanation, at most 120 words.",
  'Reply with JSON only: {"answer": string, "numbersUsed": [{"label": string, "value": string}]}, listing every number you quoted with its unit.',
].join("\n");

// --- Port of src/lib/model (docs/model-science.md), enough for the two tools. ---
const SOIL_FRACTION = { peat: 0.35, standard: 0.25, chunky: 0.18, cactus: 0.12 };
const DEPLETION = { moist: 0.3, average: 0.5, dry: 0.8 };
const clampDays = (d) => Math.min(60, Math.max(1, d));
function predict({ potDiameterCm, soil, preference, tempC, rhPct, dli }) {
  if (!(potDiameterCm >= 5 && potDiameterCm <= 60)) throw new RangeError("potDiameterCm must be between 5 and 60");
  if (!(rhPct >= 0 && rhPct <= 100)) throw new RangeError("rhPct must be between 0 and 100");
  if (!(tempC >= -10 && tempC <= 50)) throw new RangeError("tempC must be between -10 and 50");
  if (!(dli >= 0 && dli <= 80)) throw new RangeError("dli must be between 0 and 80");
  if (!(soil in SOIL_FRACTION) || !(preference in DEPLETION)) throw new RangeError("unknown soil or preference");
  const vpd = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3)) * (1 - rhPct / 100);
  const r = potDiameterCm / 2;
  const budgetL = ((Math.PI * r ** 2 * 0.9 * potDiameterCm) / 1000) * SOIL_FRACTION[soil] * DEPLETION[preference];
  const lossL = (vpd + 0.05 * dli) * Math.PI * (r / 100) ** 2;
  const latestDays = clampDays(Math.ceil(budgetL / (lossL * 0.85)));
  return {
    earliestDays: clampDays(Math.floor(budgetL / (lossL * 1.15))),
    latestDays,
    capped: latestDays === 60,
    factors: {
      vpdKPa: Number(vpd.toFixed(2)),
      dli: Number(dli.toFixed(1)),
      budgetMl: Math.round(budgetL * 1000),
      lossMlPerDay: Math.round(lossL * 1000),
      centralDays: Number((budgetL / lossL).toFixed(1)),
    },
  };
}
const base = {
  potDiameterCm: CONTEXT.pot.diameterCm,
  soil: CONTEXT.pot.soil,
  preference: CONTEXT.wateringPreference,
  tempC: CONTEXT.environment.tempC,
  rhPct: CONTEXT.environment.rhPct,
  dli: CONTEXT.light.dli,
};
const WHAT_IF_KEY = { temp: "tempC", humidity: "rhPct", dli: "dli", pot: "potDiameterCm" };
function runTool(name, args = {}) {
  try {
    if (name === "predict_watering") return { output: predict(args) };
    if (name === "what_if" && WHAT_IF_KEY[args.change] && typeof args.value === "number") {
      const key = WHAT_IF_KEY[args.change];
      const after = predict({ ...base, [key]: args.value });
      return { output: { change: args.change, from: base[key], to: args.value, before: predict(base), after } };
    }
    return { error: `Unknown tool or bad arguments: ${name}` };
  } catch (err) {
    return { error: err instanceof RangeError ? err.message : "Tool failed" };
  }
}

// Same declarations and answer schema as src/lib/ai (zod.toJSONSchema output without $schema).
const num = (description) => ({ type: "number", description });
const TOOLS = [
  {
    name: "predict_watering",
    description:
      "Run the tested watering model for any pot, soil, preference and room. Returns the range of days " +
      "until watering and its factors (VPD kPa, DLI, water budget mL, daily loss mL/day, central days).",
    parametersJsonSchema: {
      type: "object",
      properties: {
        potDiameterCm: num("Pot top diameter in cm (5–60)"),
        soil: { type: "string", enum: ["peat", "standard", "chunky", "cactus"], description: "Potting mix" },
        preference: {
          type: "string",
          enum: ["moist", "average", "dry"],
          description: "How dry the plant may get before watering",
        },
        tempC: num("Room temperature in °C"),
        rhPct: num("Relative humidity in %"),
        dli: num("Daily light integral in mol/m²/day"),
      },
      required: ["potDiameterCm", "soil", "preference", "tempC", "rhPct", "dli"],
      additionalProperties: false,
    },
  },
  {
    name: "what_if",
    description:
      "Rerun the model for this same plant with exactly one input changed (temp, humidity, dli or pot). " +
      "Returns the prediction before and after the change.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        change: {
          type: "string",
          enum: ["temp", "humidity", "dli", "pot"],
          description: "Which input to change: temp (°C), humidity (%), dli or pot (cm)",
        },
        value: num("The new value, in that input's unit"),
      },
      required: ["change", "value"],
      additionalProperties: false,
    },
  },
];
const label = { type: "string", minLength: 1, maxLength: 80 };
const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string", minLength: 1, maxLength: 900 },
    numbersUsed: {
      maxItems: 12,
      type: "array",
      items: {
        type: "object",
        properties: { label, value: label },
        required: ["label", "value"],
        additionalProperties: false,
      },
    },
  },
  required: ["answer", "numbersUsed"],
  additionalProperties: false,
};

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
