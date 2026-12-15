import type { DayRange } from "./care-event";
import { assertDayRange } from "./validate";

// Bounds and memory of the per-plant calibration (issue #26, AC4): the logs can at most halve or double the
// model's range, and only the most recent checks count so a changed spot or season is picked up quickly.
export const MIN_CALIBRATION_FACTOR = 0.5;
export const MAX_CALIBRATION_FACTOR = 2;
export const CALIBRATION_WINDOW = 5;

/**
 * One logged check against the prediction that was current at the time:
 * "water" = the owner watered after `daysSinceLastWatering` days,
 * "soil_wet" = the soil was still wet after `daysSinceLastWatering` days.
 */
export type Observation = {
  kind: "water" | "soil_wet";
  daysSinceLastWatering: number;
  predicted: DayRange;
};

/** Per-plant multiplier for the predicted range, learned from the owner's logs; 1 = no adjustment. */
export function calibrationFactor(observations: Observation[]): number {
  observations.forEach(assertObservation);
  const ratios = observations.flatMap(observedRatio).slice(-CALIBRATION_WINDOW);
  if (ratios.length === 0) return 1;
  const meanLog = ratios.reduce((sum, r) => sum + Math.log(r), 0) / ratios.length;
  return Math.min(MAX_CALIBRATION_FACTOR, Math.max(MIN_CALIBRATION_FACTOR, Math.exp(meanLog)));
}

/** Actual ÷ predicted drying time for one observation, or nothing when it says nothing about the model. */
function observedRatio({ kind, daysSinceLastWatering: days, predicted }: Observation): number[] {
  const central = (predicted.earliestDays + predicted.latestDays) / 2;
  if (kind === "water") return [days / central];
  // Soil still wet once the window had opened: it needed at least one more day than that.
  return days >= predicted.earliestDays ? [(days + 1) / central] : [];
}

/** Scale a predicted range by the calibration factor, keeping whole days and 1 ≤ earliest ≤ latest. */
export function adjustPrediction(prediction: DayRange, factor: number): DayRange {
  assertDayRange("prediction", prediction);
  if (!Number.isFinite(factor) || factor <= 0) {
    throw new RangeError(`factor must be a positive finite number, got ${factor}`);
  }
  const earliestDays = Math.max(1, Math.round(prediction.earliestDays * factor));
  return { earliestDays, latestDays: Math.max(earliestDays, Math.round(prediction.latestDays * factor)) };
}

function assertObservation(o: Observation, i: number): void {
  const days = o.daysSinceLastWatering;
  if (!Number.isFinite(days) || days < 0) {
    throw new RangeError(`observations[${i}].daysSinceLastWatering must be ≥ 0, got ${days}`);
  }
  assertDayRange(`observations[${i}].predicted`, o.predicted);
}
