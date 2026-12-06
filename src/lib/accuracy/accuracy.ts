import { MAX_PREDICTION_DAYS, MIN_PREDICTION_DAYS } from "@/lib/model";
import { assertInRange } from "@/lib/model/validate";

/** Baseline the model is compared against: the common "water once a week" rule. */
export const DEFAULT_SCHEDULE_DAYS = 7;

export type AccuracyRecord = {
  earliestDays: number;
  latestDays: number;
  centralDays: number;
  /** Observed days between waterings (from the care log). */
  actualDays: number;
};

export type PredictionScore = { withinRange: boolean; errorDays: number };

/** Is the observed interval inside the predicted range, and how far was the central estimate? */
export function scorePrediction(record: AccuracyRecord): PredictionScore {
  const { earliestDays, latestDays, centralDays, actualDays } = record;
  if (!Number.isInteger(actualDays) || actualDays < 1) {
    throw new RangeError(`actualDays must be a whole number ≥ 1, got ${actualDays}`);
  }
  return {
    withinRange: earliestDays <= actualDays && actualDays <= latestDays,
    errorDays: Math.abs(centralDays - actualDays),
  };
}

/** How far a fixed every-N-days schedule was from the observed interval. */
export function scheduleErrorDays(actualDays: number, scheduleDays = DEFAULT_SCHEDULE_DAYS): number {
  assertInRange("scheduleDays", scheduleDays, MIN_PREDICTION_DAYS, MAX_PREDICTION_DAYS);
  return Math.abs(scheduleDays - actualDays);
}

export type AccuracySummary =
  | { count: 0; hitRate: null; modelMaeDays: null; scheduleMaeDays: null; modelBetter: null }
  | { count: number; hitRate: number; modelMaeDays: number; scheduleMaeDays: number; modelBetter: boolean };

export function accuracySummary(
  records: readonly AccuracyRecord[],
  scheduleDays = DEFAULT_SCHEDULE_DAYS,
): AccuracySummary {
  if (records.length === 0) {
    return { count: 0, hitRate: null, modelMaeDays: null, scheduleMaeDays: null, modelBetter: null };
  }
  let hits = 0;
  let modelError = 0;
  let scheduleError = 0;
  for (const r of records) {
    const score = scorePrediction(r);
    if (score.withinRange) hits++;
    modelError += score.errorDays;
    scheduleError += scheduleErrorDays(r.actualDays, scheduleDays);
  }
  const n = records.length;
  const modelMaeDays = modelError / n;
  const scheduleMaeDays = scheduleError / n;
  return { count: n, hitRate: hits / n, modelMaeDays, scheduleMaeDays, modelBetter: modelMaeDays < scheduleMaeDays };
}
