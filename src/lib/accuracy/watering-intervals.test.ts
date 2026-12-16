import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { wateringIntervals, type AccuracyEvent } from "./watering-intervals";

function water(on: string, earliest: number | null = null, latest: number | null = null): AccuracyEvent {
  return { kind: "water", on, predictedEarliestDays: earliest, predictedLatestDays: latest };
}
function other(kind: "soil_wet" | "fertilize" | "repot", on: string): AccuracyEvent {
  return { kind, on, predictedEarliestDays: null, predictedLatestDays: null };
}

describe("#32 — predicted range vs actual days for each logged watering", () => {
  it("pairs each watering with the prediction stored on the previous watering", () => {
    const events = [water("2026-11-01", 9, 13), water("2026-11-12", 9, 13), water("2026-11-20", 4, 7)];
    expect(wateringIntervals(events)).toEqual([
      { fromOn: "2026-11-01", toOn: "2026-11-12", actualDays: 11, predicted: { earliestDays: 9, latestDays: 13 } },
      { fromOn: "2026-11-12", toOn: "2026-11-20", actualDays: 8, predicted: { earliestDays: 9, latestDays: 13 } },
    ]);
  });

  it("sorts unsorted input by date and ignores non-water events", () => {
    const events = [
      water("2026-11-12", 4, 7),
      other("soil_wet", "2026-11-09"),
      water("2026-11-01", 9, 13),
      other("fertilize", "2026-11-05"),
      other("repot", "2026-11-15"),
    ];
    expect(wateringIntervals(events)).toEqual([
      { fromOn: "2026-11-01", toOn: "2026-11-12", actualDays: 11, predicted: { earliestDays: 9, latestDays: 13 } },
    ]);
  });

  it("returns no intervals for fewer than two waterings", () => {
    expect(wateringIntervals([])).toEqual([]);
    expect(wateringIntervals([water("2026-11-01", 9, 13)])).toEqual([]);
  });

  it("has a null prediction when the previous watering stored none", () => {
    const [interval] = wateringIntervals([water("2026-11-01", 9, null), water("2026-11-04")]);
    expect(interval.predicted).toBeNull();
    expect(interval.actualDays).toBe(3);
  });

  it("counts calendar days across a month end and a DST change", () => {
    const [interval] = wateringIntervals([water("2026-10-28", 9, 13), water("2026-11-03")]);
    expect(interval.actualDays).toBe(6);
  });

  it("rejects a malformed date with a RangeError naming `on`", () => {
    expect(() => wateringIntervals([water("2026-11-01"), water("11/04/2026")])).toThrow(RangeError);
    expect(() => wateringIntervals([water("2026-11-01"), water("11/04/2026")])).toThrow(/on/);
  });

  const isoDay = fc
    .date({ min: new Date("2024-01-01T00:00:00Z"), max: new Date("2027-12-31T00:00:00Z"), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10));
  const prediction = fc.option(fc.integer({ min: 1, max: 60 }), { nil: null });
  const event = fc.record({
    kind: fc.constantFrom("water", "soil_wet", "fertilize", "repot") as fc.Arbitrary<AccuracyEvent["kind"]>,
    on: isoDay,
    predictedEarliestDays: prediction,
    predictedLatestDays: prediction,
  });

  it("property: one interval per watering after the first, never negative days, input not mutated", () => {
    fc.assert(
      fc.property(fc.array(event, { maxLength: 20 }), (events) => {
        const copy = structuredClone(events);
        const intervals = wateringIntervals(events);
        const waterings = events.filter((e) => e.kind === "water").length;
        expect(intervals).toHaveLength(Math.max(0, waterings - 1));
        for (const i of intervals) expect(i.actualDays).toBeGreaterThanOrEqual(0);
        expect(events).toEqual(copy);
      }),
    );
  });

  it("property: adding non-water events never changes the intervals", () => {
    const nonWater = event.map((e) => ({ ...e, kind: "soil_wet" as const }));
    fc.assert(
      fc.property(fc.array(event, { maxLength: 10 }), fc.array(nonWater, { maxLength: 10 }), (events, extra) => {
        const waterOnly = events.filter((e) => e.kind === "water");
        // Stable sort ties: only compare when watering dates are distinct.
        fc.pre(new Set(waterOnly.map((e) => e.on)).size === waterOnly.length);
        expect(wateringIntervals([...events, ...extra])).toEqual(wateringIntervals(waterOnly));
      }),
    );
  });
});
