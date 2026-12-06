export type AccuracyRecord = {
  earliestDays: number;
  latestDays: number;
  centralDays: number;
  /** Observed days between waterings (from the care log). */
  actualDays: number;
};

export type PredictionScore = { withinRange: boolean; errorDays: number };

export function scorePrediction(_record: AccuracyRecord): PredictionScore {
  throw new Error("not implemented");
}
