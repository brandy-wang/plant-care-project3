import { describe, expect, it } from "vitest";
import { lossCorrection, wateringIntervals, type CareEvent } from "./care-log";

describe("AC1 — watering intervals from care events", () => {
  it("returns days between consecutive waterings", () => {
    const events: CareEvent[] = [
      { day: 0, kind: "watered" },
      { day: 7, kind: "watered" },
      { day: 15, kind: "watered" },
    ];
    expect(wateringIntervals(events)).toEqual([7, 8]);
  });

  it("ignores still-wet checks", () => {
    const events: CareEvent[] = [
      { day: 0, kind: "watered" },
      { day: 5, kind: "still-wet" },
      { day: 9, kind: "watered" },
    ];
    expect(wateringIntervals(events)).toEqual([9]);
  });

  it("returns [] with fewer than two waterings", () => {
    expect(wateringIntervals([])).toEqual([]);
    expect(wateringIntervals([{ day: 3, kind: "watered" }])).toEqual([]);
  });

  it("rejects negative or fractional days", () => {
    expect(() => wateringIntervals([{ day: -1, kind: "watered" }])).toThrow(RangeError);
    expect(() => wateringIntervals([{ day: 1.5, kind: "watered" }])).toThrow(/day/);
  });

  it("rejects events out of order", () => {
    const events: CareEvent[] = [
      { day: 5, kind: "watered" },
      { day: 2, kind: "watered" },
    ];
    expect(() => wateringIntervals(events)).toThrow(RangeError);
  });
});

describe("AC2 — loss correction from observed intervals", () => {
  it("is 1 with no observations", () => {
    expect(lossCorrection(10, [])).toBe(1);
  });

  it("is 1 when the plant dries exactly as predicted", () => {
    expect(lossCorrection(10, [8, 10, 12])).toBe(1);
  });

  it("uses only the last 3 intervals", () => {
    expect(lossCorrection(10, [30, 8, 10, 12])).toBe(1);
  });

  it("is 2 when the plant dries in half the predicted time", () => {
    expect(lossCorrection(12, [6, 6])).toBe(2);
  });

  it("matches the pothos example (central 10.735 d, watered every 8 d)", () => {
    expect(lossCorrection(10.734967763804507, [8, 8, 8])).toBeCloseTo(1.34187, 5);
  });

  it("clamps to 0.5–2", () => {
    expect(lossCorrection(12, [30])).toBe(0.5);
    expect(lossCorrection(12, [2])).toBe(2);
  });
});
