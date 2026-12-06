import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scheduleErrorDays, scorePrediction, type AccuracyRecord } from "./accuracy";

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

describe("AC2 — fixed-schedule error", () => {
  it("defaults to a 7-day schedule", () => {
    expect(scheduleErrorDays(11)).toBe(4);
    expect(scheduleErrorDays(6)).toBe(1);
  });

  it("uses a custom schedule", () => {
    expect(scheduleErrorDays(11, 10)).toBe(1);
  });

  it("rejects a schedule outside 1–60 days", () => {
    expect(() => scheduleErrorDays(7, 0)).toThrow(/scheduleDays/);
    expect(() => scheduleErrorDays(7, 61)).toThrow(RangeError);
  });

  it("property: never negative, 0 only when actual equals the schedule", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 1, max: 60 }), (actual, schedule) => {
        const e = scheduleErrorDays(actual, schedule);
        expect(e).toBeGreaterThanOrEqual(0);
        expect(e === 0).toBe(actual === schedule);
      }),
    );
  });
});
