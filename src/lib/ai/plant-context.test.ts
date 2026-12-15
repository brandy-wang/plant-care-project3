import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { toPlantContext, type PlantContextInput } from "./plant-context";

const NOW = new Date("2026-12-14T12:00:00Z");
const daysBefore = (days: number, hours = 0) => new Date(NOW.getTime() - (days * 24 + hours) * 3_600_000);

const pothos: PlantContextInput = {
  speciesCommonName: "Golden pothos",
  plant: { potDiameterCm: 15, soil: "standard", preference: "average" },
  env: { tempC: 22, rhPct: 50, dli: 5 },
  now: NOW,
  careEvents: [
    { kind: "watered", at: daysBefore(4, 3) },
    { kind: "soil-still-wet", at: daysBefore(2) },
    { kind: "watered", at: daysBefore(12) },
  ],
};

describe("toPlantContext — the only data sent to Gemini", () => {
  it("carries species, care category, pot, soil and environment", () => {
    const c = toPlantContext(pothos);
    expect(c.species).toBe("Golden pothos");
    expect(c.careCategory).toBe("Average watering");
    expect(c.wateringPreference).toBe("average");
    expect(c.pot).toEqual({ diameterCm: 15, soil: "standard" });
    expect(c.environment).toEqual({ tempC: 22, rhPct: 50 });
  });

  it("labels each watering preference as a care category", () => {
    const label = (preference: "moist" | "average" | "dry") =>
      toPlantContext({ ...pothos, plant: { ...pothos.plant, preference } }).careCategory;
    expect(label("moist")).toBe("Moisture-loving");
    expect(label("dry")).toBe("Drought-tolerant");
  });

  it("gives light as DLI with its ½×–2× range", () => {
    expect(toPlantContext(pothos).light).toEqual({ dli: 5, dliLow: 2.5, dliHigh: 10 });
  });

  it("includes the predicted range and its factors, rounded for reading", () => {
    const { prediction } = toPlantContext(pothos);
    expect(prediction.earliestDays).toBe(9);
    expect(prediction.latestDays).toBe(13);
    expect(prediction.capped).toBe(false);
    expect(prediction.factors).toEqual({
      vpdKPa: 1.32,
      dli: 5,
      budgetMl: 298,
      lossMlPerDay: 28,
      centralDays: 10.7,
    });
  });

  it("counts whole days since the most recent watering", () => {
    expect(toPlantContext(pothos).daysSinceWatered).toBe(4);
    expect(toPlantContext({ ...pothos, careEvents: [] }).daysSinceWatered).toBeNull();
  });

  it("lists recent care-event kinds with days ago, newest first", () => {
    expect(toPlantContext(pothos).recentCareEvents).toEqual([
      { kind: "soil-still-wet", daysAgo: 2 },
      { kind: "watered", daysAgo: 4 },
      { kind: "watered", daysAgo: 12 },
    ]);
  });

  it("keeps at most the 5 most recent care events", () => {
    const careEvents = Array.from({ length: 8 }, (_, i) => ({ kind: "watered" as const, at: daysBefore(i * 3) }));
    const events = toPlantContext({ ...pothos, careEvents }).recentCareEvents;
    expect(events.map((e) => e.daysAgo)).toEqual([0, 3, 6, 9, 12]);
  });

  it("has exactly the documented top-level keys", () => {
    expect(Object.keys(toPlantContext(pothos)).sort()).toEqual(
      [
        "careCategory",
        "daysSinceWatered",
        "environment",
        "light",
        "pot",
        "prediction",
        "recentCareEvents",
        "species",
        "wateringPreference",
      ].sort(),
    );
  });

  it("property: owner/sitter ids, names, emails, tokens, nicknames, rooms and coordinates never reach the JSON", () => {
    // Wrap each injected value in markers so a short random string can't match ordinary JSON by accident.
    const pii = fc.string({ minLength: 1, maxLength: 20 }).map((s) => `PII${s}ZZ`);
    // Precise coordinates: 6 decimals, last digit non-zero, so they can't collide with rounded plant numbers.
    const coordinate = fc
      .integer({ min: 100_001, max: 89_999_999 })
      .filter((n) => n % 10 !== 0)
      .map((n) => n / 1e6);
    fc.assert(
      fc.property(
        fc.record({
          ownerId: pii,
          ownerName: pii,
          ownerEmail: pii.map((s) => `${s}@example.com`),
          sitterId: pii,
          sitterName: pii,
          inviteToken: pii,
          nickname: pii,
          room: pii,
          note: pii,
          actorId: pii,
        }),
        coordinate,
        coordinate,
        (p, latitude, longitude) => {
          // A realistic plant record carries more than the context needs; toPlantContext must pick, not spread.
          const record = {
            ...pothos,
            id: p.ownerId,
            ownerId: p.ownerId,
            owner: { id: p.ownerId, name: p.ownerName, email: p.ownerEmail },
            sitters: [{ id: p.sitterId, name: p.sitterName, inviteToken: p.inviteToken }],
            nickname: p.nickname,
            room: p.room,
            latitude,
            longitude,
            env: { ...pothos.env, latitude },
            plant: { ...pothos.plant, nickname: p.nickname },
            careEvents: pothos.careEvents.map((e) => ({ ...e, note: p.note, actorId: p.actorId })),
          };
          const json = JSON.stringify(toPlantContext(record));
          for (const value of Object.values(p)) expect(json).not.toContain(value);
          expect(json).not.toContain("PII");
          expect(json).not.toContain(String(latitude));
          expect(json).not.toContain(String(longitude));
        },
      ),
    );
  });
});
