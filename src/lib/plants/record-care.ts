import { getPlant, listCareEvents, logOwnerCareEvent, type Db } from "@/lib/db";
import type { CareEventKind } from "@/lib/schedule";
import { plantStatus } from "./plant-status";

/**
 * Log care on one of the owner's plants on date `on` (validated by the caller to be between arrival and today). A watering stores the range predicted for the next
 * interval (after this watering, with the plant's updated calibration) so accuracy can be measured later.
 * Returns null when the plant isn't the owner's.
 */
export async function recordOwnerCare(
  db: Db,
  ownerId: string,
  plantId: string,
  kind: CareEventKind,
  on: string,
  extra: { newPotDiameterCm?: number } = {},
) {
  const plant = await getPlant(db, ownerId, plantId);
  if (!plant) return null;
  let snapshot = {};
  if (kind === "water") {
    const events = (await listCareEvents(db, ownerId, plantId, 500)) ?? [];
    const withThis = [...events, { kind, on, predictedEarliestDays: null, predictedLatestDays: null }];
    const { prediction } = plantStatus(plant, withThis as Parameters<typeof plantStatus>[1], on);
    snapshot = { predictedEarliestDays: prediction.earliestDays, predictedLatestDays: prediction.latestDays };
  }
  return logOwnerCareEvent(db, ownerId, plantId, {
    kind,
    on,
    newPotDiameterCm: kind === "repot" ? (extra.newPotDiameterCm ?? null) : null,
    ...snapshot,
  });
}
