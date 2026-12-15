import { describe, expect, it } from "vitest";
import { accuracySummary, hasEnoughData, MIN_INTERVALS_FOR_SUMMARY, wateringIntervals, type AccuracyEvent } from ".";

function water(on: string): AccuracyEvent {
  return { kind: "water", on, predictedEarliestDays: 9, predictedLatestDays: 13 };
}

describe("#32 — empty state when there's not enough data", () => {
  it("needs 3 scored waterings", () => {
    expect(MIN_INTERVALS_FOR_SUMMARY).toBe(3);
  });

  it("is false with no scored intervals", () => {
    expect(hasEnoughData(accuracySummary([]))).toBe(false);
  });

  it("is false with 2 scored intervals and true with 3", () => {
    const days = ["2026-11-01", "2026-11-11", "2026-11-21", "2026-12-01"];
    expect(hasEnoughData(accuracySummary(wateringIntervals(days.slice(0, 3).map(water))))).toBe(false);
    expect(hasEnoughData(accuracySummary(wateringIntervals(days.map(water))))).toBe(true);
  });

  it("does not count intervals without a prediction", () => {
    const unpredicted = (on: string): AccuracyEvent => ({ ...water(on), predictedLatestDays: null });
    const events = [water("2026-11-01"), water("2026-11-11"), unpredicted("2026-11-21"), water("2026-12-01")];
    expect(hasEnoughData(accuracySummary(wateringIntervals(events)))).toBe(false);
  });
});
