import { describe, expect, it } from "vitest";
import { observationsFrom, plantStatus, type StoredCareEvent } from "./plant-status";

const plant = {
  speciesId: "golden-pothos",
  categoryId: "tropical-foliage",
  windowDirection: "E",
  windowDistance: "near",
  luxReading: null,
  potDiameterCm: 15,
  soil: "standard",
  tempC: 21,
  rhPct: 45,
  latitudeDeg: 37.4,
  arrivedOn: "2026-11-01",
} as const;

const ev = (kind: StoredCareEvent["kind"], on: string, e?: number, l?: number): StoredCareEvent => ({
  kind,
  on,
  predictedEarliestDays: e ?? null,
  predictedLatestDays: l ?? null,
});

describe("observationsFrom", () => {
  it("pairs each watering and soil check with the prediction stored on the previous watering", () => {
    const obs = observationsFrom([
      ev("water", "2026-12-01", 9, 13),
      ev("soil_wet", "2026-12-11"),
      ev("water", "2026-12-13", 10, 14),
      ev("fertilize", "2026-12-13"),
    ]);
    expect(obs).toEqual([
      { kind: "soil_wet", daysSinceLastWatering: 10, predicted: { earliestDays: 9, latestDays: 13 } },
      { kind: "water", daysSinceLastWatering: 12, predicted: { earliestDays: 9, latestDays: 13 } },
    ]);
  });

  it("skips events with no earlier watering or no stored prediction, and accepts unsorted input", () => {
    expect(
      observationsFrom([ev("water", "2026-12-10"), ev("soil_wet", "2026-12-01"), ev("water", "2026-12-20")]),
    ).toEqual([]);
  });
});

describe("plantStatus", () => {
  it("a new plant's first watering window counts from its arrival date", () => {
    const status = plantStatus(plant, [], "2026-11-02");
    expect(status.schedule.water.lastOn).toBeNull();
    expect(status.calibration).toBe(1);
    expect(status.tasks).toEqual([]);
    expect(status.waterIn.fromDays).toBe(status.prediction.earliestDays - 1);
  });

  it("lists watering as due once the window opens, and overdue after it closes", () => {
    const { prediction } = plantStatus(plant, [], "2026-11-01");
    const openDay = new Date(Date.UTC(2026, 10, 1 + prediction.earliestDays)).toISOString().slice(0, 10);
    expect(plantStatus(plant, [], openDay).tasks.map((t) => t.kind)).toContain("water");
    const lateDay = new Date(Date.UTC(2026, 10, 1 + prediction.latestDays + 2)).toISOString().slice(0, 10);
    const late = plantStatus(plant, [], lateDay).tasks.find((t) => t.kind === "water");
    expect(late).toMatchObject({ status: "overdue", overdueDays: 2 });
  });

  it("soil still wet at the predicted time stretches later predictions", () => {
    const base = plantStatus(plant, [ev("water", "2026-11-10", 5, 7)], "2026-11-11");
    const wet = plantStatus(
      plant,
      [ev("water", "2026-11-10", 5, 7), ev("soil_wet", "2026-11-17"), ev("water", "2026-11-20", 5, 7)],
      "2026-11-21",
    );
    expect(wet.calibration).toBeGreaterThan(1);
    expect(wet.prediction.latestDays).toBeGreaterThanOrEqual(base.prediction.latestDays);
  });
});

describe("plantStatus for a plant that arrived long before it was added", () => {
  it("counts schedules from the day it was added to the app, not from years ago", () => {
    const old = { ...plant, arrivedOn: "2024-11-01", addedOn: "2026-12-14" };
    expect(plantStatus(old, [], "2026-12-14").tasks).toEqual([]);
    expect(plantStatus(old, [], "2026-12-14").schedule.repot.dueOn > "2026-12-14").toBe(true);
  });

  it("still counts care the owner back-dated to before the day it was added", () => {
    const old = { ...plant, arrivedOn: "2026-10-01", addedOn: "2026-12-10" };
    const watered = {
      kind: "water" as const,
      on: "2026-12-05",
      predictedEarliestDays: null,
      predictedLatestDays: null,
    };
    expect(plantStatus(old, [watered], "2026-12-14").schedule.water.lastOn).toBe("2026-12-05");
  });
});
