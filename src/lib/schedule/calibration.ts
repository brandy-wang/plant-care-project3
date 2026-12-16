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

/**
 * Per-plant multiplier for the predicted range, learned from the owner's logs; 1 = no adjustment.
 * `observations` must be in date order (oldest first): a soil-wet check is judged against the factor in
 * effect when it was logged.
 */
export function calibrationFactor(observations: Observation[]): number {
  observations.forEach(assertObservation);
  const ratios: number[] = [];
  let factor = 1;
  for (const observation of observations) {
    const ratio = observedRatio(observation, factor);
    if (ratio === undefined) continue;
    ratios.push(ratio);
    const recent = ratios.slice(-CALIBRATION_WINDOW);
    const meanLog = recent.reduce((sum, r) => sum + Math.log(r), 0) / recent.length;
    factor = Math.min(MAX_CALIBRATION_FACTOR, Math.max(MIN_CALIBRATION_FACTOR, Math.exp(meanLog)));
  }
  return factor;
}

/** Actual ÷ predicted drying time for one observation, or undefined when it says nothing about the model. */
function observedRatio(
  { kind, daysSinceLastWatering: days, predicted }: Observation,
  factorSoFar: number,
): number | undefined {
  const central = (predicted.earliestDays + predicted.latestDays) / 2;
  if (kind === "water") return days > 0 ? days / central : undefined; // 0 days: a double tap, not a drying time
  // Soil still wet once the window had opened: it needed at least one more day than that. It is a lower
  // bound, so it can only push the prediction later, never pull it sooner (AC4).
  return days >= predicted.earliestDays ? Math.max((days + 1) / central, factorSoFar) : undefined;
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
