import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { dayLengthHours, dayOfYear } from "./window-light";

const BOSTON_LATITUDE_DEG = 42.4;

describe("AC3 — dayOfYear from an ISO date", () => {
  it("counts from 1 on 1 January", () => {
    expect(dayOfYear("2026-01-01")).toBe(1);
    expect(dayOfYear("2026-03-20")).toBe(79);
    expect(dayOfYear("2026-06-21")).toBe(172);
    expect(dayOfYear("2026-12-21")).toBe(355);
    expect(dayOfYear("2026-12-31")).toBe(365);
  });

  it("handles leap years", () => {
    expect(dayOfYear("2028-03-01")).toBe(61);
    expect(dayOfYear("2028-12-31")).toBe(366);
  });

  it("rejects malformed or impossible dates, naming isoDate", () => {
    expect(() => dayOfYear("2026-13-01")).toThrow(RangeError);
    expect(() => dayOfYear("2026-02-30")).toThrow(/isoDate/);
    expect(() => dayOfYear("21/12/2026")).toThrow(/isoDate/);
    expect(() => dayOfYear("2026-12-21T00:00:00Z")).toThrow(/isoDate/);
  });
});

describe("AC3 — day length (FAO-56 eqs 24, 25, 34)", () => {
  // Unrounded FAO-56 values at 42.4° N (docs/research/window-dli.md worked values: 8.9 h / ~12 h / 15.1 h).
  it("Boston: 8.9 h on 21 Dec, ~12 h at the March equinox, 15.1 h on 21 Jun", () => {
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 355)).toBeCloseTo(8.891, 3);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 79)).toBeCloseTo(11.914, 3);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 79)).toBeCloseTo(12, 0);
    expect(dayLengthHours(BOSTON_LATITUDE_DEG, 172)).toBeCloseTo(15.109, 3);
  });

  it("is 12 h at the equator all year", () => {
    expect(dayLengthHours(0, 1)).toBeCloseTo(12, 10);
    expect(dayLengthHours(0, 200)).toBeCloseTo(12, 10);
  });

  it("mirrors between hemispheres", () => {
    expect(dayLengthHours(-BOSTON_LATITUDE_DEG, 355)).toBeCloseTo(24 - dayLengthHours(BOSTON_LATITUDE_DEG, 355), 10);
  });

  it("rejects latitudes outside ±66° and days outside 1–366", () => {
    expect(() => dayLengthHours(66.1, 100)).toThrow(/latitudeDeg/);
    expect(() => dayLengthHours(-67, 100)).toThrow(RangeError);
    expect(() => dayLengthHours(40, 0)).toThrow(/dayOfYear/);
    expect(() => dayLengthHours(40, 367)).toThrow(/dayOfYear/);
    expect(() => dayLengthHours(Number.NaN, 100)).toThrow(/latitudeDeg/);
  });

  it("property: day length is within [0, 24] h", () => {
    fc.assert(
      fc.property(fc.double({ min: -66, max: 66, noNaN: true }), fc.integer({ min: 1, max: 366 }), (lat, day) => {
        const h = dayLengthHours(lat, day);
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThanOrEqual(24);
      }),
    );
  });
});
