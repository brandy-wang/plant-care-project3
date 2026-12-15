import { describe, expect, it } from "vitest";
import type { Plant } from "@/lib/db";
import { askContextFor } from "./ask-context";
import { predictForPlant } from "./plant-model";
import type { StoredCareEvent } from "./plant-status";

const plant = {
  id: "11111111-1111-4111-8111-111111111111",
  ownerId: "user_owner_secret",
  nickname: "Planty McPlantface",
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
  createdAt: new Date("2026-11-01T18:00:00Z"),
} as Plant;

const ev = (kind: StoredCareEvent["kind"], on: string): StoredCareEvent => ({
  kind,
  on,
  predictedEarliestDays: null,
  predictedLatestDays: null,
});
const now = new Date("2026-12-15T20:00:00Z"); // 12:00 in Los Angeles

describe("askContextFor", () => {
  it("uses the catalog species name and the same model numbers as the plant page", () => {
    const ctx = askContextFor(plant, [], now);
    const { prediction, light } = predictForPlant(plant, "2026-12-15");
    expect(ctx.species).toBe("Golden pothos");
    expect(ctx.prediction).toMatchObject({ earliestDays: prediction.earliestDays, latestDays: prediction.latestDays });
    expect(ctx.light.dli).toBeCloseTo(light.dli, 5);
    expect(ctx.pot).toEqual({ diameterCm: 15, soil: "standard" });
  });

  it("never includes the owner id or the nickname", () => {
    const json = JSON.stringify(askContextFor(plant, [], now));
    expect(json).not.toContain("user_owner_secret");
    expect(json).not.toContain("Planty");
  });

  it("sends waterings and soil-still-wet checks as days ago; leaves out fertilizing and repotting", () => {
    const ctx = askContextFor(
      plant,
      [
        ev("water", "2026-12-10"),
        ev("soil_wet", "2026-12-14"),
        ev("fertilize", "2026-12-12"),
        ev("repot", "2026-12-01"),
      ],
      now,
    );
    expect(ctx.daysSinceWatered).toBe(5);
    expect(ctx.recentCareEvents).toEqual([
      { kind: "soil-still-wet", daysAgo: 1 },
      { kind: "watered", daysAgo: 5 },
    ]);
  });

  it("names an uncatalogued plant by its care category", () => {
    expect(askContextFor({ ...plant, speciesId: null }, [], now).species).toBe("Unknown species (Tropical foliage)");
  });
});
