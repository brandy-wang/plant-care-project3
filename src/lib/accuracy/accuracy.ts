export type AccuracyRecord = {
  earliestDays: number;
  latestDays: number;
  centralDays: number;
  /** Observed days between waterings (from the care log). */
  actualDays: number;
};

export type PredictionScore = { withinRange: boolean; errorDays: number };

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

export function scheduleErrorDays(_actualDays: number, _scheduleDays?: number): number {
  throw new Error("not implemented");
}
