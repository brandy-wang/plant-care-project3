import { and, desc, eq, gte, inArray, isNull, lte, type SQL } from "drizzle-orm";
import type { NewCareEvent } from "./care-events";
import type { Db } from "./client";
import { careEvents, plants, sharePlants, shares, type CareEventRow, type Plant } from "./schema";

export type SitterPlant = { plant: Plant; ownerId: string; endsOn: string; events: CareEventRow[] };

/** A share accepted by this sitter, not revoked, and running on `day` (both ends inclusive). */
function activeFor(sitterId: string, day: string): SQL {
  return and(
    eq(shares.sitterId, sitterId),
    isNull(shares.revokedAt),
    lte(shares.startsOn, day),
    gte(shares.endsOn, day),
    // createShare only links the owner's plants; checked again so a bad row can never leak another owner's plant.
    eq(plants.ownerId, shares.ownerId),
  )!;
}

/** Plants the sitter is looking after today, each once with its latest share end date and care log. */
export async function listSitterPlants(db: Db, sitterId: string, today: string): Promise<SitterPlant[]> {
  const rows = await db
    .select({ plant: plants, ownerId: shares.ownerId, endsOn: shares.endsOn })
    .from(sharePlants)
    .innerJoin(shares, eq(shares.id, sharePlants.shareId))
    .innerJoin(plants, eq(plants.id, sharePlants.plantId))
    .where(activeFor(sitterId, today))
    .orderBy(plants.nickname);
  const byPlant = new Map<string, Omit<SitterPlant, "events">>();
  for (const row of rows) {
    const seen = byPlant.get(row.plant.id);
    if (!seen || row.endsOn > seen.endsOn) byPlant.set(row.plant.id, row);
  }
  if (byPlant.size === 0) return [];
  const events = await db
    .select()
    .from(careEvents)
    .where(inArray(careEvents.plantId, [...byPlant.keys()]))
    .orderBy(desc(careEvents.on), desc(careEvents.createdAt));
  return [...byPlant.values()].map((s) => ({ ...s, events: events.filter((e) => e.plantId === s.plant.id) }));
}

export const SITTER_CARE_KINDS = ["water", "soil_wet", "fertilize"] as const;
export type SitterCareKind = (typeof SITTER_CARE_KINDS)[number];

export async function logSitterCareEvent(
  _db: Db,
  _sitterId: string,
  _plantId: string,
  _event: Omit<NewCareEvent, "newPotDiameterCm">,
): Promise<CareEventRow | null> {
  throw new Error("not implemented");
}
