import type { AccuracySummary } from "./accuracy-summary";

export const MIN_INTERVALS_FOR_SUMMARY = 0;

export function hasEnoughData(_summary: AccuracySummary): boolean {
  throw new Error("not implemented");
}
