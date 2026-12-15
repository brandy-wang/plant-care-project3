import type { AccuracySummary } from "./accuracy-summary";

/** Fewer scored waterings than this and the accuracy page shows its empty state instead of numbers. */
export const MIN_INTERVALS_FOR_SUMMARY = 3;

export function hasEnoughData(summary: AccuracySummary): boolean {
  return summary.intervals >= MIN_INTERVALS_FOR_SUMMARY;
}
