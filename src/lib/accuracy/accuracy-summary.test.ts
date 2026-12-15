import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { accuracySummary } from "./accuracy-summary";
import type { WateringInterval } from "./watering-intervals";

function interval(actualDays: number, earliestDays: number, latestDays: number): WateringInterval {
  return { fromOn: "2026-11-01", toOn: "2026-11-02", actualDays, predicted: { earliestDays, latestDays } };
}

// Reference records shown in docs/mockups/accuracy/v1.html.
const reference = [interval(11, 9, 13), interval(8, 9, 13), interval(6, 4, 7)];

describe("#32 — share inside the range and mean absolute error vs a fixed schedule", () => {
  it("summarises the reference records: 2 of 3 in range, model MAE 1/3, 7-day MAE 2", () => {
    const s = accuracySummary(reference);
    expect(s.intervals).toBe(3);
    expect(s.inRange).toBe(2);
    expect(s.inRangeShare).toBeCloseTo(2 / 3, 10);
    expect(s.modelMaeDays).toBeCloseTo(1 / 3, 10);
    expect(s.fixedMaeDays).toBeCloseTo(2, 10);
  });

  it("measures a late watering by its distance past the latest day", () => {
    expect(accuracySummary([interval(16, 9, 13)]).modelMaeDays).toBe(3);
  });

  it("counts both range edges as inside", () => {
    const s = accuracySummary([interval(9, 9, 13), interval(13, 9, 13)]);
    expect(s.inRange).toBe(2);
    expect(s.modelMaeDays).toBe(0);
  });

  it("uses fixedScheduleDays for the fixed-schedule error", () => {
    expect(accuracySummary(reference, { fixedScheduleDays: 10 }).fixedMaeDays).toBeCloseTo((1 + 2 + 4) / 3, 10);
  });

  it("skips intervals without a prediction", () => {
    const unpredicted: WateringInterval = { ...interval(30, 1, 1), predicted: null };
    expect(accuracySummary([...reference, unpredicted])).toEqual(accuracySummary(reference));
  });

  it("returns nulls when no interval has a prediction", () => {
    const unpredicted: WateringInterval = { ...interval(5, 1, 1), predicted: null };
    for (const intervals of [[], [unpredicted]]) {
      expect(accuracySummary(intervals)).toEqual({
        intervals: 0,
        inRange: 0,
        inRangeShare: null,
        modelMaeDays: null,
        fixedMaeDays: null,
      });
    }
  });

  const predicted = fc
    .tuple(fc.integer({ min: 0, max: 90 }), fc.integer({ min: 1, max: 60 }), fc.integer({ min: 0, max: 30 }))
    .map(([actual, earliest, width]) => interval(actual, earliest, earliest + width));

  it("property: 0 ≤ inRange ≤ intervals, share in [0, 1], MAEs ≥ 0", () => {
    fc.assert(
      fc.property(fc.array(predicted, { minLength: 1, maxLength: 20 }), (intervals) => {
        const s = accuracySummary(intervals);
        expect(s.intervals).toBe(intervals.length);
        expect(s.inRange).toBeGreaterThanOrEqual(0);
        expect(s.inRange).toBeLessThanOrEqual(s.intervals);
        expect(s.inRangeShare).toBeGreaterThanOrEqual(0);
        expect(s.inRangeShare).toBeLessThanOrEqual(1);
        expect(s.modelMaeDays).toBeGreaterThanOrEqual(0);
        expect(s.fixedMaeDays).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("property: an interval inside its range contributes 0 error", () => {
    fc.assert(
      fc.property(
        fc.array(predicted, { minLength: 1, maxLength: 20 }),
        fc.integer({ min: 1, max: 60 }),
        fc.integer({ min: 0, max: 30 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (intervals, earliest, width, at) => {
          const inside = interval(Math.round(earliest + at * width), earliest, earliest + width);
          const n = intervals.length;
          const before = accuracySummary(intervals);
          const after = accuracySummary([...intervals, inside]);
          expect(after.inRange).toBe(before.inRange + 1);
          expect(after.modelMaeDays! * (n + 1)).toBeCloseTo(before.modelMaeDays! * n, 8);
        },
      ),
    );
  });
});
