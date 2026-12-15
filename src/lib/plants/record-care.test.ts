import { beforeAll, expect, it } from "vitest";
import { createPlant, createTestDb, getPlant, listCareEvents, type Db } from "@/lib/db";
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
