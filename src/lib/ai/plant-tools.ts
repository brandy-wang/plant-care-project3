import { z } from "zod";
import { predictWatering, SOIL_TYPES, WATERING_PREFERENCES, type EnvInput, type PlantInput } from "@/lib/model";
import type { AiToolDeclaration } from "./ai-client";
import { toGeminiJsonSchema } from "./json-schema";
import { summarizePrediction, type PlantContext } from "./plant-context";

// Tool args come from the LLM: untrusted, so zod-parse them. Ranges are enforced by the model's own RangeErrors.
const PredictWateringArgs = z.object({
  potDiameterCm: z.number().describe("Pot top diameter in cm (5–60)"),
  soil: z.enum(SOIL_TYPES).describe("Potting mix"),
  preference: z.enum(WATERING_PREFERENCES).describe("How dry the plant may get before watering"),
  tempC: z.number().describe("Room temperature in °C"),
  rhPct: z.number().describe("Relative humidity in %"),
  dli: z.number().describe("Daily light integral in mol/m²/day"),
});

const WHAT_IF_CHANGES = ["temp", "humidity", "dli", "pot"] as const;
type WhatIfChange = (typeof WHAT_IF_CHANGES)[number];

const WhatIfArgs = z.object({
  change: z.enum(WHAT_IF_CHANGES).describe("Which input to change: temp (°C), humidity (%), dli or pot (cm)"),
  value: z.number().describe("The new value, in that input's unit"),
});

export const PLANT_TOOL_DECLARATIONS: readonly AiToolDeclaration[] = [
  {
    name: "predict_watering",
    description:
      "Run the tested watering model for any pot, soil, preference and room. Returns the range of days " +
      "until watering and its factors (VPD kPa, DLI, water budget mL, daily loss mL/day, central days).",
    parametersJsonSchema: toGeminiJsonSchema(PredictWateringArgs),
  },
  {
    name: "what_if",
    description:
      "Rerun the model for this same plant with exactly one input changed (temp, humidity, dli or pot). " +
      "Returns the prediction before and after the change.",
    parametersJsonSchema: toGeminiJsonSchema(WhatIfArgs),
  },
];

export type ToolResult = { output: unknown } | { error: string };

function contextInputs(context: PlantContext): { plant: PlantInput; env: EnvInput } {
  return {
    plant: { potDiameterCm: context.pot.diameterCm, soil: context.pot.soil, preference: context.wateringPreference },
    env: { tempC: context.environment.tempC, rhPct: context.environment.rhPct, dli: context.light.dli },
  };
}

function whatIf(context: PlantContext, change: WhatIfChange, value: number) {
  const { plant, env } = contextInputs(context);
  const changed: Record<WhatIfChange, { from: number; plant: PlantInput; env: EnvInput }> = {
    temp: { from: env.tempC, plant, env: { ...env, tempC: value } },
    humidity: { from: env.rhPct, plant, env: { ...env, rhPct: value } },
    dli: { from: env.dli, plant, env: { ...env, dli: value } },
    pot: { from: plant.potDiameterCm, plant: { ...plant, potDiameterCm: value }, env },
  };
  const next = changed[change];
  return {
    change,
    from: next.from,
    to: value,
    before: summarizePrediction(predictWatering(plant, env)),
    after: summarizePrediction(predictWatering(next.plant, next.env)),
  };
}

/** Execute one tool call from the model. Never throws: bad args or model RangeErrors become `{ error }`. */
export function runPlantTool(name: string | undefined, args: unknown, context: PlantContext): ToolResult {
  try {
    if (name === "predict_watering") {
      const a = PredictWateringArgs.parse(args);
      const plant = { potDiameterCm: a.potDiameterCm, soil: a.soil, preference: a.preference };
      return { output: summarizePrediction(predictWatering(plant, { tempC: a.tempC, rhPct: a.rhPct, dli: a.dli })) };
    }
    if (name === "what_if") {
      const a = WhatIfArgs.parse(args);
      return { output: whatIf(context, a.change, a.value) };
    }
    return { error: `Unknown tool: ${name}` };
  } catch (err) {
    if (err instanceof z.ZodError) return { error: `Invalid arguments: ${z.prettifyError(err)}` };
    if (err instanceof RangeError) return { error: err.message };
    return { error: "Tool failed" };
  }
}
