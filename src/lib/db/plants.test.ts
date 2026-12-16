import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type Db } from "./client";
import { createPlant, deletePlant, getPlant, listPlants, updatePlant } from "./plants";
import { listCareEvents, listCareEventsForOwner, logOwnerCareEvent } from "./care-events";
import type { NewPlant } from "./schema";

const ALICE = "user_alice";
const BOB = "user_bob";

const pothos: NewPlant = {
  nickname: "Planty",
  speciesId: "golden-pothos",
  categoryId: "tropical-foliage",
  windowDirection: "E",
  windowDistance: "near",
  potDiameterCm: 15,
  soil: "standard",
  arrivedOn: "2026-12-01",
};

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 30_000);

describe("plants (owner-scoped)", () => {
  it("creates a plant for its owner with defaults for climate and location", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    expect(plant).toMatchObject({ ownerId: ALICE, nickname: "Planty", tempC: 21, rhPct: 45, latitudeDeg: 37.4 });
    expect(plant.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("lists only the signed-in owner's plants", async () => {
    await createPlant(db, BOB, { ...pothos, nickname: "Bob's fern", categoryId: "ferns" });
    const mine = await listPlants(db, ALICE);
    expect(mine.map((p) => p.ownerId)).toEqual(mine.map(() => ALICE));
    expect(mine.some((p) => p.nickname === "Bob's fern")).toBe(false);
  });

  it("returns null for another owner's plant, an unknown id or a malformed id", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    expect(await getPlant(db, ALICE, plant.id)).not.toBeNull();
    expect(await getPlant(db, BOB, plant.id)).toBeNull();
    expect(await getPlant(db, ALICE, "00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await getPlant(db, ALICE, "not-a-uuid'; drop table plants;--")).toBeNull();
  });

  it("updates and deletes only the owner's plant", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    expect(await updatePlant(db, BOB, plant.id, { nickname: "stolen" })).toBeNull();
    expect((await updatePlant(db, ALICE, plant.id, { nickname: "Planty II" }))?.nickname).toBe("Planty II");
    expect(await deletePlant(db, BOB, plant.id)).toBe(false);
    expect(await deletePlant(db, ALICE, plant.id)).toBe(true);
    expect(await getPlant(db, ALICE, plant.id)).toBeNull();
  });

  it("rejects values outside the CHECK constraints", async () => {
    await expect(createPlant(db, ALICE, { ...pothos, soil: "sand" })).rejects.toThrow();
    await expect(createPlant(db, ALICE, { ...pothos, windowDirection: "UP" })).rejects.toThrow();
    await expect(createPlant(db, ALICE, { ...pothos, potDiameterCm: 200 })).rejects.toThrow();
  });
});

describe("care events (owner-scoped)", () => {
  it("logs an event with the prediction made at the time, and lists newest first", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    await logOwnerCareEvent(db, ALICE, plant.id, {
      kind: "water",
      on: "2026-12-05",
      predictedEarliestDays: 9,
      predictedLatestDays: 13,
    });
    await logOwnerCareEvent(db, ALICE, plant.id, { kind: "soil_wet", on: "2026-12-14" });
    const events = await listCareEvents(db, ALICE, plant.id);
    expect(events?.map((e) => e.kind)).toEqual(["soil_wet", "water"]);
    expect(events?.[1]).toMatchObject({ actorId: ALICE, actorRole: "owner", predictedEarliestDays: 9 });
  });

  it("refuses to log or list events on another owner's plant", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    expect(await logOwnerCareEvent(db, BOB, plant.id, { kind: "water", on: "2026-12-05" })).toBeNull();
    expect(await listCareEvents(db, BOB, plant.id)).toBeNull();
  });

  it("repotting with a new pot size updates the plant's pot", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    await logOwnerCareEvent(db, ALICE, plant.id, { kind: "repot", on: "2026-12-10", newPotDiameterCm: 18 });
    expect((await getPlant(db, ALICE, plant.id))?.potDiameterCm).toBe(18);
  });

  it("lists every event across the owner's plants for the home screen, and no one else's", async () => {
    const mine = await createPlant(db, ALICE, pothos);
    const theirs = await createPlant(db, BOB, pothos);
    await logOwnerCareEvent(db, ALICE, mine.id, { kind: "water", on: "2026-12-11" });
    await logOwnerCareEvent(db, BOB, theirs.id, { kind: "water", on: "2026-12-11" });
    const all = await listCareEventsForOwner(db, ALICE);
    expect(all.some((e) => e.plantId === mine.id)).toBe(true);
    expect(all.some((e) => e.plantId === theirs.id)).toBe(false);
    expect(await listCareEventsForOwner(db, "user_nobody")).toEqual([]);
  });

  it("a repot with an impossible pot size is refused before anything is written", async () => {
    const plant = await createPlant(db, ALICE, pothos);
    await expect(
      logOwnerCareEvent(db, ALICE, plant.id, { kind: "repot", on: "2026-12-10", newPotDiameterCm: 80 }),
    ).rejects.toThrow(RangeError);
    expect(await listCareEvents(db, ALICE, plant.id)).toEqual([]);
    expect((await getPlant(db, ALICE, plant.id))?.potDiameterCm).toBe(pothos.potDiameterCm);
  });
});
