import { getPlant, listCareEvents, logOwnerCareEvent, type Db } from "@/lib/db";
import type { CareEventKind } from "@/lib/schedule";
import { plantStatus } from "./plant-status";

/**
 * Log care on one of the owner's plants for `today`. A watering stores the model's range for the next
 * interval (before calibration): calibration is learned against the model, so the factor converges on the
 * owner's real interval, and the accuracy page scores the model. Logging the same kind of care twice on one
 * day (a double tap) returns the first event. Returns null when the plant isn't the owner's.
 */
export async function recordOwnerCare(
  db: Db,
  ownerId: string,
  plantId: string,
  kind: CareEventKind,
  today: string,
  extra: { newPotDiameterCm?: number } = {},
) {
  const plant = await getPlant(db, ownerId, plantId);
  if (!plant) return null;
  const events = (await listCareEvents(db, ownerId, plantId, 500)) ?? [];
  const sameDay = events.find((e) => e.kind === kind && e.on === today);
  if (sameDay) return sameDay;
  let snapshot = {};
  if (kind === "water") {
    const { modelPrediction } = plantStatus(plant, events as Parameters<typeof plantStatus>[1], today);
    snapshot = {
      predictedEarliestDays: modelPrediction.earliestDays,
      predictedLatestDays: modelPrediction.latestDays,
    };
  }
  return logOwnerCareEvent(db, ownerId, plantId, {
    kind,
    on: today,
    newPotDiameterCm: kind === "repot" ? (extra.newPotDiameterCm ?? null) : null,
    ...snapshot,
  });
}
