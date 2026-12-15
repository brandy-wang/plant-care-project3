/**
 * Shared fixture for the one-off LLM smoke scripts (gemini-smoke.mjs, openrouter-smoke.mjs): the sample
 * pothos context, the question, the system instruction, a port of the watering model for the two tools, and
 * the tool and answer schemas. All of it mirrors src/lib/ai, so every provider gets the same request.
 */
export const QUESTION = "What if the humidity dropped to 30%? Would I need to water sooner?";

// toPlantContext() for the sample pothos (src/lib/plants/sample-plants.ts), no care log.
export const CONTEXT = {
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

export const SYSTEM_INSTRUCTION = [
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
export function predict({ potDiameterCm, soil, preference, tempC, rhPct, dli }) {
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
export const base = {
  potDiameterCm: CONTEXT.pot.diameterCm,
  soil: CONTEXT.pot.soil,
  preference: CONTEXT.wateringPreference,
  tempC: CONTEXT.environment.tempC,
  rhPct: CONTEXT.environment.rhPct,
  dli: CONTEXT.light.dli,
};
const WHAT_IF_KEY = { temp: "tempC", humidity: "rhPct", dli: "dli", pot: "potDiameterCm" };
export function runTool(name, args = {}) {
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
export const TOOLS = [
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
export const ANSWER_SCHEMA = {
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
