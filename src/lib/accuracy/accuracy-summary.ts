import type { WateringInterval } from "./watering-intervals";

export type AccuracySummary = {
  /** Intervals that had a prediction; only these are scored. */
  intervals: number;
  inRange: number;
  inRangeShare: number | null;
  modelMaeDays: number | null;
  fixedMaeDays: number | null;
};

/** Days outside [earliest, latest]: 0 inside the range, else the distance to the nearest edge. */
function modelErrorDays(actualDays: number, earliestDays: number, latestDays: number): number {
  return Math.max(0, earliestDays - actualDays, actualDays - latestDays);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Scores the intervals that had a prediction: share inside the predicted range, and mean absolute error
 * in days for the model and for a fixed "water every N days" schedule. Nulls when nothing can be scored.
 */
export function accuracySummary(
  intervals: readonly WateringInterval[],
  { fixedScheduleDays = 7 }: { fixedScheduleDays?: number } = {},
): AccuracySummary {
  const scored = intervals.flatMap((i) => (i.predicted ? [{ actualDays: i.actualDays, ...i.predicted }] : []));
  if (scored.length === 0) {
    return { intervals: 0, inRange: 0, inRangeShare: null, modelMaeDays: null, fixedMaeDays: null };
  }

  const modelErrors = scored.map((s) => modelErrorDays(s.actualDays, s.earliestDays, s.latestDays));
  const inRange = modelErrors.filter((e) => e === 0).length;
  return {
    intervals: scored.length,
    inRange,
    inRangeShare: inRange / scored.length,
    modelMaeDays: mean(modelErrors),
    fixedMaeDays: mean(scored.map((s) => Math.abs(s.actualDays - fixedScheduleDays))),
  };
}
