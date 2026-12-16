import {
  getPlant,
  listCareEvents,
  listSitterPlants,
  logOwnerCareEvent,
  logSitterCareEvent,
  type CareEventRow,
  type Db,
  type SitterCareKind,
} from "@/lib/db";
import type { CareEventKind } from "@/lib/schedule";
import { plantStatus } from "./plant-status";

/**
 * Log care on one of the owner's plants on date `on`. A watering stores the model's range for the next
 * interval (before calibration): calibration is learned against the model, so the factor converges on the
 * owner's real interval, and the accuracy page scores the model. Logging the same kind of care twice on one
 * day (a double tap) returns the first event. Returns null when the plant isn't the owner's.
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
  const events = (await listCareEvents(db, ownerId, plantId, 500)) ?? [];
  const sameDay = events.find((e) => e.kind === kind && e.on === on);
  if (sameDay) return sameDay;
  let snapshot = {};
  if (kind === "water") {
    const { modelPrediction } = plantStatus(plant, events as Parameters<typeof plantStatus>[1], on);
    snapshot = {
      predictedEarliestDays: modelPrediction.earliestDays,
      predictedLatestDays: modelPrediction.latestDays,
    };
  }
  return logOwnerCareEvent(db, ownerId, plantId, {
    kind,
    on,
    newPotDiameterCm: kind === "repot" ? (extra.newPotDiameterCm ?? null) : null,
    ...snapshot,
  });
}

/**
 * Log care as the sitter on date `on` (a plant shared with them that day only): same double-tap rule and
 * prediction snapshot as `recordOwnerCare`, so sitter care feeds calibration and accuracy. Null when not allowed.
 */
export async function recordSitterCare(
  db: Db,
  sitterId: string,
  plantId: string,
  kind: SitterCareKind,
  on: string,
): Promise<CareEventRow | null> {
  const shared = (await listSitterPlants(db, sitterId, on)).find((s) => s.plant.id === plantId);
  if (!shared) return null;
  const sameDay = shared.events.find((e) => e.kind === kind && e.on === on);
  if (sameDay) return sameDay;
  let snapshot = {};
  if (kind === "water") {
    const { modelPrediction } = plantStatus(shared.plant, shared.events as Parameters<typeof plantStatus>[1], on);
    snapshot = {
      predictedEarliestDays: modelPrediction.earliestDays,
      predictedLatestDays: modelPrediction.latestDays,
    };
  }
  return logSitterCareEvent(db, sitterId, plantId, { kind, on, ...snapshot });
}
