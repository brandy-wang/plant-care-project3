import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scorePrediction, type AccuracyRecord } from "./accuracy";

const CENTRAL = 10.734967763804507; // pothos, unrounded (docs/hw5 python3 check)
const pothos = (actualDays: number): AccuracyRecord => ({
  earliestDays: 9,
  latestDays: 13,
  centralDays: CENTRAL,
  actualDays,
});

describe("AC1 — score one prediction", () => {
  it("is within range and reports the error in days", () => {
    const s = scorePrediction(pothos(11));
    expect(s.withinRange).toBe(true);
    expect(s.errorDays).toBeCloseTo(0.2650322361954931, 12);
  });

  it("is outside the range when the plant dried sooner", () => {
    const s = scorePrediction(pothos(8));
    expect(s.withinRange).toBe(false);
    expect(s.errorDays).toBeCloseTo(2.734967763804507, 12);
  });

  it("counts both range ends as hits", () => {
    expect(scorePrediction(pothos(9)).withinRange).toBe(true);
    expect(scorePrediction(pothos(13)).withinRange).toBe(true);
    expect(scorePrediction(pothos(14)).withinRange).toBe(false);
  });

  it("rejects actualDays that is not a whole number ≥ 1", () => {
    expect(() => scorePrediction(pothos(0))).toThrow(/actualDays/);
    expect(() => scorePrediction(pothos(2.5))).toThrow(RangeError);
  });

  it("property: error is never negative and is 0 exactly at the central day", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), (actual) => {
        const s = scorePrediction({ earliestDays: 1, latestDays: 60, centralDays: actual, actualDays: actual });
        expect(s.errorDays).toBe(0);
        expect(scorePrediction(pothos(actual)).errorDays).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});
