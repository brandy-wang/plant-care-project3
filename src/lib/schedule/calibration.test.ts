import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { adjustPrediction, calibrationFactor, type Observation } from "./calibration";

const typical = { earliestDays: 9, latestDays: 13 }; // central 11
const tens = { earliestDays: 8, latestDays: 12 }; // central 10
const water = (days: number, predicted = tens): Observation => ({
  kind: "water",
  daysSinceLastWatering: days,
  predicted,
});
const soilWet = (days: number, predicted = tens): Observation => ({
  kind: "soil_wet",
  daysSinceLastWatering: days,
  predicted,
});

const range = fc
  .tuple(fc.integer({ min: 1, max: 60 }), fc.integer({ min: 0, max: 30 }))
  .map(([e, extra]) => ({ earliestDays: e, latestDays: Math.min(60, e + extra) }));
const observation: fc.Arbitrary<Observation> = fc.record({
  kind: fc.constantFrom("water" as const, "soil_wet" as const),
  daysSinceLastWatering: fc.integer({ min: 0, max: 120 }),
  predicted: range,
});

describe("AC4 — calibration factor from watering logs", () => {
  it("is 1 with no observations", () => {
    expect(calibrationFactor([])).toBe(1);
  });

  it("watering earlier than predicted gives a factor below 1 (days / central)", () => {
    expect(calibrationFactor([water(6, typical)])).toBeCloseTo(0.545455, 6);
  });

  it("is the geometric mean of the ratios", () => {
    expect(calibrationFactor([water(6, typical), water(8)])).toBeCloseTo(0.660578, 6);
  });

  it("soil still wet once watering was due counts as (days + 1) / central", () => {
    expect(calibrationFactor([soilWet(12, typical)])).toBeCloseTo(1.181818, 6);
  });

  it("soil still wet never pulls the prediction sooner (AC4: it pushes watering later)", () => {
    expect(calibrationFactor([soilWet(9, typical)])).toBe(1); // needed ≥ 10 of 11 days: no reason to go sooner
    expect(calibrationFactor([water(15), soilWet(9, typical)])).toBeCloseTo(1.5, 6);
  });

  it("ignores a 0-day watering (a double tap logs two waterings on one day)", () => {
    expect(calibrationFactor([water(0)])).toBe(1);
    expect(calibrationFactor([water(6, typical), water(0, typical)])).toBeCloseTo(0.545455, 6);
  });

  it("property: with fewer than 5 observations, appending a soil-still-wet check never lowers the factor", () => {
    fc.assert(
      fc.property(
        fc.array(observation, { maxLength: 4 }),
        fc.integer({ min: 0, max: 120 }),
        range,
        (obs, days, predicted) =>
          calibrationFactor([...obs, soilWet(days, predicted)]) >= calibrationFactor(obs) - 1e-12,
      ),
    );
  });

  it("ignores soil still wet before the window opened (the model never said to water)", () => {
    expect(calibrationFactor([soilWet(5, typical)])).toBe(1);
    expect(calibrationFactor([water(6, typical), soilWet(3)])).toBeCloseTo(0.545455, 6);
  });

  it("mixes water and soil-wet observations", () => {
    expect(calibrationFactor([water(6, typical), water(8), soilWet(12, typical)])).toBeCloseTo(0.801924, 6);
  });

  it("uses only the last 5 counted observations", () => {
    const old = water(1); // ratio 0.1, dropped
    const recent = [water(12), water(10), soilWet(4), water(8), water(15), water(11)];
    expect(calibrationFactor([old, ...recent])).toBeCloseTo(1.096355, 6);
  });

  it("is clamped to [0.5, 2]", () => {
    expect(calibrationFactor([water(30, typical)])).toBe(2);
    expect(calibrationFactor([water(2, typical)])).toBe(0.5);
  });

  it("property: always within [0.5, 2]", () => {
    fc.assert(
      fc.property(fc.array(observation, { maxLength: 20 }), (obs) => {
        const f = calibrationFactor(obs);
        expect(f).toBeGreaterThanOrEqual(0.5);
        expect(f).toBeLessThanOrEqual(2);
      }),
    );
  });

  it("property: with fewer than 5 observations, appending a ratio above the factor never lowers it", () => {
    fc.assert(
      fc.property(
        fc.array(observation, { maxLength: 4 }),
        range,
        fc.integer({ min: 1, max: 60 }),
        (obs, predicted, extraDays) => {
          const before = calibrationFactor(obs);
          const central = (predicted.earliestDays + predicted.latestDays) / 2;
          const days = Math.floor(before * central) + extraDays; // ratio = days / central > before
          const after = calibrationFactor([...obs, water(days, predicted)]);
          expect(after).toBeGreaterThanOrEqual(before - 1e-12);
        },
      ),
    );
  });

  it("property: a soil-wet check before the window opened never changes the factor, wherever it sits", () => {
    fc.assert(
      fc.property(
        fc.array(observation, { maxLength: 12 }),
        fc.nat(),
        range.filter((r) => r.earliestDays > 1),
        fc.nat(),
        (obs, at, predicted, d) => {
          const early = soilWet(d % predicted.earliestDays, predicted);
          const i = at % (obs.length + 1);
          const withEarly = [...obs.slice(0, i), early, ...obs.slice(i)];
          expect(calibrationFactor(withEarly)).toBe(calibrationFactor(obs));
        },
      ),
    );
  });
});

describe("AC4 — adjusted watering range", () => {
  it("leaves the range alone with factor 1", () => {
    expect(adjustPrediction({ earliestDays: 9, latestDays: 13 }, 1)).toEqual({ earliestDays: 9, latestDays: 13 });
  });

  it("watering earlier than predicted pulls the range sooner", () => {
    const factor = calibrationFactor([water(6, typical)]); // 0.5454…
    expect(adjustPrediction(typical, factor)).toEqual({ earliestDays: 5, latestDays: 7 });
  });

  it("soil still wet when watering was due pushes the range later", () => {
    const factor = calibrationFactor([soilWet(12, typical)]); // 1.1818…
    expect(adjustPrediction(typical, factor)).toEqual({ earliestDays: 11, latestDays: 15 });
  });

  it("keeps earliest at least 1 and latest at least earliest", () => {
    expect(adjustPrediction({ earliestDays: 1, latestDays: 1 }, 0.5)).toEqual({ earliestDays: 1, latestDays: 1 });
    expect(adjustPrediction({ earliestDays: 1, latestDays: 2 }, 0.5)).toEqual({ earliestDays: 1, latestDays: 1 });
  });

  it("property: whole days, 1 ≤ earliest ≤ latest, and monotone in the factor", () => {
    const factor = fc.double({ min: 0.5, max: 2, noNaN: true });
    fc.assert(
      fc.property(range, factor, factor, (p, f1, f2) => {
        const [lo, hi] = f1 <= f2 ? [f1, f2] : [f2, f1];
        const a = adjustPrediction(p, lo);
        const b = adjustPrediction(p, hi);
        expect(Number.isInteger(a.earliestDays) && Number.isInteger(a.latestDays)).toBe(true);
        expect(a.earliestDays).toBeGreaterThanOrEqual(1);
        expect(a.earliestDays).toBeLessThanOrEqual(a.latestDays);
        expect(b.earliestDays).toBeGreaterThanOrEqual(a.earliestDays);
        expect(b.latestDays).toBeGreaterThanOrEqual(a.latestDays);
      }),
    );
  });
});

describe("input validation — RangeError naming the parameter", () => {
  it("rejects negative or non-finite days since watering", () => {
    expect(() => calibrationFactor([water(-1)])).toThrow(/daysSinceLastWatering/);
    expect(() => calibrationFactor([water(Number.NaN)])).toThrow(RangeError);
  });

  it("rejects an impossible predicted range", () => {
    expect(() => calibrationFactor([water(5, { earliestDays: 0, latestDays: 3 })])).toThrow(/earliestDays/);
    expect(() => calibrationFactor([water(5, { earliestDays: 6, latestDays: 3 })])).toThrow(/latestDays/);
    expect(() => adjustPrediction({ earliestDays: 6, latestDays: 3 }, 1)).toThrow(/latestDays/);
  });

  it("rejects a factor that is not a positive finite number", () => {
    expect(() => adjustPrediction(typical, 0)).toThrow(/factor/);
    expect(() => adjustPrediction(typical, Number.NaN)).toThrow(/factor/);
    expect(() => adjustPrediction(typical, Number.POSITIVE_INFINITY)).toThrow(/factor/);
  });
});
