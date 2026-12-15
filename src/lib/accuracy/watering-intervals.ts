export type AccuracyEvent = {
  kind: "water" | "soil_wet" | "fertilize" | "repot";
  /** ISO calendar date, "YYYY-MM-DD". */
  on: string;
  predictedEarliestDays: number | null;
  predictedLatestDays: number | null;
};

export type WateringInterval = {
  fromOn: string;
  toOn: string;
  actualDays: number;
  predicted: { earliestDays: number; latestDays: number } | null;
};

export function wateringIntervals(_events: readonly AccuracyEvent[]): WateringInterval[] {
  throw new Error("not implemented");
}
