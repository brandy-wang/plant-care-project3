import {
  predictWatering,
  type EnvInput,
  type PlantInput,
  type SoilType,
  type WateringPrediction,
  type WateringPreference,
} from "@/lib/model";

/** Care-log kinds from PRD story 3 ("watered" or "soil still wet"). */
export type CareEventKind = "watered" | "soil-still-wet";

/** What the server knows about a plant. Anything else on the record is ignored, never forwarded. */
export type PlantContextInput = {
  speciesCommonName: string;
  plant: PlantInput;
  env: EnvInput;
  /** Injected clock, so this module stays pure. */
  now: Date;
  careEvents: ReadonlyArray<{ kind: CareEventKind; at: Date }>;
};

export type PredictionSummary = {
  earliestDays: number;
  latestDays: number;
  capped: boolean;
  factors: { vpdKPa: number; dli: number; budgetMl: number; lossMlPerDay: number; centralDays: number };
};

/** The ONLY data sent to Gemini: plant and model numbers, no people, no location. */
export type PlantContext = {
  species: string;
  careCategory: string;
  wateringPreference: WateringPreference;
  pot: { diameterCm: number; soil: SoilType };
  environment: { tempC: number; rhPct: number };
  light: { dli: number; dliLow: number; dliHigh: number };
  prediction: PredictionSummary;
  daysSinceWatered: number | null;
  recentCareEvents: Array<{ kind: CareEventKind; daysAgo: number }>;
};

const CARE_CATEGORY: Readonly<Record<WateringPreference, string>> = {
  moist: "Moisture-loving",
  average: "Average watering",
  dry: "Drought-tolerant",
};

const MS_PER_DAY = 86_400_000;
const MAX_RECENT_EVENTS = 5;
const MAX_SPECIES_CHARS = 80;
// A lux reading converted to DLI is rough; the UI and the agent quote it as ½×–2×.
const DLI_LOW_FACTOR = 0.5;
const DLI_HIGH_FACTOR = 2;

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

/** Model output rounded for reading (mL, 2-decimal kPa, 1-decimal days and DLI). */
export function summarizePrediction(prediction: WateringPrediction): PredictionSummary {
  const { factors } = prediction;
  return {
    earliestDays: prediction.earliestDays,
    latestDays: prediction.latestDays,
    capped: prediction.capped,
    factors: {
      vpdKPa: round(factors.vpdKPa, 2),
      dli: round(factors.dli, 1),
      budgetMl: Math.round(factors.budgetL * 1000),
      lossMlPerDay: Math.round(factors.lossLPerDay * 1000),
      centralDays: round(factors.centralDays, 1),
    },
  };
}

const daysAgo = (now: Date, at: Date) => Math.max(0, Math.floor((now.getTime() - at.getTime()) / MS_PER_DAY));

/** Build the Gemini context by picking fields explicitly (never spreading the input). */
export function toPlantContext(input: PlantContextInput): PlantContext {
  const { potDiameterCm, soil, preference } = input.plant;
  const { tempC, rhPct, dli } = input.env;
  const events = input.careEvents
    .map((e) => ({ kind: e.kind, daysAgo: daysAgo(input.now, e.at) }))
    .sort((a, b) => a.daysAgo - b.daysAgo);
  const lastWatered = events.find((e) => e.kind === "watered");

  return {
    species: input.speciesCommonName.trim().slice(0, MAX_SPECIES_CHARS),
    careCategory: CARE_CATEGORY[preference],
    wateringPreference: preference,
    pot: { diameterCm: potDiameterCm, soil },
    environment: { tempC, rhPct },
    light: { dli, dliLow: round(dli * DLI_LOW_FACTOR, 1), dliHigh: round(dli * DLI_HIGH_FACTOR, 1) },
    prediction: summarizePrediction(predictWatering({ potDiameterCm, soil, preference }, { tempC, rhPct, dli })),
    daysSinceWatered: lastWatered ? lastWatered.daysAgo : null,
    recentCareEvents: events.slice(0, MAX_RECENT_EVENTS),
  };
}
