import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { accuracySummary, scheduleErrorDays, scorePrediction, type AccuracyRecord } from "./accuracy";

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

describe("AC3 — accuracy summary vs. a fixed schedule", () => {
  const records: AccuracyRecord[] = [
    pothos(11),
    pothos(8),
    { earliestDays: 4, latestDays: 7, centralDays: CENTRAL / 2, actualDays: 6 },
  ];

  it("summarises the pothos reference records", () => {
    const s = accuracySummary(records);
    expect(s.count).toBe(3);
    expect(s.hitRate).toBeCloseTo(2 / 3, 12);
    expect(s.modelMaeDays).toBeCloseTo(1.2108387060325823, 12);
    expect(s.scheduleMaeDays).toBe(2);
    expect(s.modelBetter).toBe(true);
  });

  it("does not call the model better on a tie", () => {
    // Central 7 d vs. actual 6 d, and the 7-day schedule vs. actual 6 d: both 1 day off.
    const tie = { earliestDays: 6, latestDays: 8, centralDays: 7, actualDays: 6 };
    const s = accuracySummary([tie]);
    expect(s.modelMaeDays).toBe(1);
    expect(s.scheduleMaeDays).toBe(1);
    expect(s.modelBetter).toBe(false);
  });

  it("returns nulls with no records", () => {
    expect(accuracySummary([])).toEqual({
      count: 0,
      hitRate: null,
      modelMaeDays: null,
      scheduleMaeDays: null,
      modelBetter: null,
    });
  });

  it("passes the schedule through", () => {
    expect(accuracySummary(records, 10).scheduleMaeDays).toBeCloseTo(7 / 3, 12); // (|10−11| + |10−8| + |10−6|) / 3
  });

  const record = fc
    .tuple(
      fc.integer({ min: 1, max: 60 }),
      fc.integer({ min: 0, max: 30 }),
      fc.double({ min: 1, max: 60, noNaN: true }),
      fc.integer({ min: 1, max: 60 }),
    )
    .map(([earliestDays, width, centralDays, actualDays]) => ({
      earliestDays,
      latestDays: earliestDays + width,
      centralDays,
      actualDays,
    }));

  it("property: hit rate in [0, 1], both MAEs ≥ 0", () => {
    fc.assert(
      fc.property(fc.array(record, { minLength: 1, maxLength: 20 }), (rs) => {
        const s = accuracySummary(rs);
        expect(s.count).toBe(rs.length);
        expect(s.hitRate).toBeGreaterThanOrEqual(0);
        expect(s.hitRate).toBeLessThanOrEqual(1);
        expect(s.modelMaeDays).toBeGreaterThanOrEqual(0);
        expect(s.scheduleMaeDays).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it("property: a schedule that matches every interval has MAE 0 and the model only ties it when exact", () => {
    fc.assert(
      fc.property(fc.array(record, { minLength: 1, maxLength: 20 }), fc.integer({ min: 1, max: 60 }), (rs, sched) => {
        const onSchedule = rs.map((r) => ({ ...r, actualDays: sched }));
        const s = accuracySummary(onSchedule, sched);
        expect(s.scheduleMaeDays).toBe(0);
        expect(s.modelBetter).toBe(false);
      }),
    );
  });
});
