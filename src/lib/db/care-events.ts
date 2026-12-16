import { desc, eq, inArray } from "drizzle-orm";
import type { Db } from "./client";
import { getPlant, updatePlant } from "./plants";
import { careEvents, MAX_POT_DIAMETER_CM, MIN_POT_DIAMETER_CM, plants, type CareEventRow } from "./schema";

export type NewCareEvent = {
  kind: CareEventRow["kind"];
  on: string;
  newPotDiameterCm?: number | null;
  predictedEarliestDays?: number | null;
  predictedLatestDays?: number | null;
};

/** Log care on one of the owner's plants. Returns null if the plant isn't theirs. Repot can change the pot size. */
export async function logOwnerCareEvent(
  db: Db,
  ownerId: string,
  plantId: string,
  event: NewCareEvent,
): Promise<CareEventRow | null> {
  const plant = await getPlant(db, ownerId, plantId);
  if (!plant) return null;
  const newPot = event.kind === "repot" ? event.newPotDiameterCm : null;
  // Neon's HTTP driver has no interactive transactions, so check first and change the pot before logging:
  // a bad size writes nothing, and the event is only logged once the pot change has succeeded.
  if (newPot != null) {
    if (!(newPot >= MIN_POT_DIAMETER_CM && newPot <= MAX_POT_DIAMETER_CM)) {
      throw new RangeError(`newPotDiameterCm must be ${MIN_POT_DIAMETER_CM}–${MAX_POT_DIAMETER_CM}, got ${newPot}`);
    }
    await updatePlant(db, ownerId, plantId, { potDiameterCm: newPot });
  }
  const [row] = await db
    .insert(careEvents)
    .values({ ...event, plantId, actorId: ownerId, actorRole: "owner" })
    .returning();
  return row;
}

/** Events for one of the owner's plants, newest first; null if the plant isn't theirs. */
export async function listCareEvents(
  db: Db,
  ownerId: string,
  plantId: string,
  limit = 50,
): Promise<CareEventRow[] | null> {
  const plant = await getPlant(db, ownerId, plantId);
  if (!plant) return null;
  return db
    .select()
    .from(careEvents)
    .where(eq(careEvents.plantId, plantId))
    .orderBy(desc(careEvents.on), desc(careEvents.createdAt))
    .limit(limit);
}

/** Every event on every plant the owner has (the home screen builds each plant's schedule from these). */
export async function listCareEventsForOwner(db: Db, ownerId: string): Promise<CareEventRow[]> {
  const owned = db.select({ id: plants.id }).from(plants).where(eq(plants.ownerId, ownerId));
  return db
    .select()
    .from(careEvents)
    .where(inArray(careEvents.plantId, owned))
    .orderBy(desc(careEvents.on), desc(careEvents.createdAt));
}
