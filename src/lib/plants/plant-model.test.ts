import { describe, expect, it } from "vitest";
import { predictForPlant } from "./plant-model";

const pothos = {
  speciesId: "golden-pothos",
  categoryId: "tropical-foliage",
  windowDirection: "E",
  windowDistance: "near",
  luxReading: null,
  potDiameterCm: 15,
  soil: "standard",
  tempC: 22,
  rhPct: 50,
  latitudeDeg: 37.4,
} as const;

describe("predictForPlant", () => {
  it("combines the care profile, window light and climate into a watering prediction", () => {
    const result = predictForPlant(pothos, "2026-12-15");
    expect(result.profile.categoryId).toBe("tropical-foliage");
    expect(result.light.source).toBe("window");
    expect(result.prediction.factors.dli).toBeCloseTo(result.light.dli, 10);
    expect(result.prediction.earliestDays).toBeGreaterThanOrEqual(1);
    expect(result.prediction.latestDays).toBeGreaterThanOrEqual(result.prediction.earliestDays);
  });

  it("a brighter window never makes watering later", () => {
    const north = predictForPlant({ ...pothos, windowDirection: "N" }, "2026-06-21");
    const south = predictForPlant({ ...pothos, windowDirection: "S", windowDistance: "sill" }, "2026-06-21");
    expect(south.prediction.factors.centralDays).toBeLessThanOrEqual(north.prediction.factors.centralDays);
  });

  it("uses the lux reading when there is one", () => {
    expect(predictForPlant({ ...pothos, luxReading: 2000 }, "2026-12-15").light.source).toBe("lux");
  });

  it("falls back to 'About 1 m' from a north window when the window is unknown", () => {
    const unknown = predictForPlant({ ...pothos, windowDirection: null, windowDistance: null }, "2026-12-15");
    const northNear = predictForPlant({ ...pothos, windowDirection: "N", windowDistance: "near" }, "2026-12-15");
    expect(unknown.light.dli).toBeCloseTo(northNear.light.dli, 10);
  });
});
