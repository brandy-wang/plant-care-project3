import type { WateringInterval } from "./watering-intervals";

export type AccuracySummary = {
  /** Intervals that had a prediction; only these are scored. */
  intervals: number;
  inRange: number;
  inRangeShare: number | null;
  modelMaeDays: number | null;
  fixedMaeDays: number | null;
};

export function accuracySummary(
  _intervals: readonly WateringInterval[],
  _options: { fixedScheduleDays?: number } = {},
): AccuracySummary {
  throw new Error("not implemented");
}
