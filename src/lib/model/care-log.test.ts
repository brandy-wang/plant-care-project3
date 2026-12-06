import { describe, expect, it } from "vitest";
import { wateringIntervals, type CareEvent } from "./care-log";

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
