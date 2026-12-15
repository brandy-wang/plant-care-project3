import { beforeAll, expect, it } from "vitest";
import { createPlant, createTestDb, getPlant, listCareEvents, type Db } from "@/lib/db";
import { addDays } from "@/lib/schedule";
import { plantStatus, type StoredCareEvent } from "./plant-status";
import { recordOwnerCare } from "./record-care";

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 30_000);

const input = {
  nickname: "Planty",
  speciesId: "golden-pothos",
  categoryId: "tropical-foliage",
  windowDirection: "E",
  windowDistance: "near",
  potDiameterCm: 15,
  soil: "standard",
  arrivedOn: "2026-12-01",
};

it("a watering stores the predicted range for the next interval", async () => {
  const plant = await createPlant(db, "owner", input);
  const event = await recordOwnerCare(db, "owner", plant.id, "water", "2026-12-10");
  expect(event?.predictedEarliestDays).toBeGreaterThanOrEqual(1);
  expect(event!.predictedLatestDays!).toBeGreaterThanOrEqual(event!.predictedEarliestDays!);
});

it("fertilizing stores no prediction; repotting can change the pot", async () => {
  const plant = await createPlant(db, "owner", input);
  expect((await recordOwnerCare(db, "owner", plant.id, "fertilize", "2026-12-10"))?.predictedEarliestDays).toBeNull();
  await recordOwnerCare(db, "owner", plant.id, "repot", "2026-12-11", { newPotDiameterCm: 18 });
  expect((await getPlant(db, "owner", plant.id))?.potDiameterCm).toBe(18);
  expect((await listCareEvents(db, "owner", plant.id))?.map((e) => e.kind)).toEqual(["repot", "fertilize"]);
});

it("refuses another owner's plant", async () => {
  const plant = await createPlant(db, "owner", input);
  expect(await recordOwnerCare(db, "intruder", plant.id, "water", "2026-12-10")).toBeNull();
});

it("calibration converges: an owner who always waters after 8 days ends up with a range centred near 8", async () => {
  const plant = await createPlant(db, "steady", { ...input, arrivedOn: "2026-10-01" });
  let on = "2026-10-01";
  for (let i = 0; i < 8; i++, on = addDays(on, 8)) await recordOwnerCare(db, "steady", plant.id, "water", on);
  const events = (await listCareEvents(db, "steady", plant.id, 500)) as StoredCareEvent[];
  const { prediction } = plantStatus(plant, events, on);
  const central = (prediction.earliestDays + prediction.latestDays) / 2;
  expect(central).toBeGreaterThanOrEqual(7);
  expect(central).toBeLessThanOrEqual(9);
});

it("logging the same care twice on one day (a double tap on Done) records it once", async () => {
  const plant = await createPlant(db, "owner", input);
  const first = await recordOwnerCare(db, "owner", plant.id, "water", "2026-12-12");
  const again = await recordOwnerCare(db, "owner", plant.id, "water", "2026-12-12");
  expect(again?.id).toBe(first?.id);
  expect((await listCareEvents(db, "owner", plant.id))?.length).toBe(1);
});
