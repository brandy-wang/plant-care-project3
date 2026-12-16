import { and, asc, eq } from "drizzle-orm";
import type { Db } from "./client";
import { isUuid } from "./ids";
import { plants, type NewPlant, type Plant } from "./schema";

// Every query here is scoped by ownerId, which callers must take from the server-side session (OWASP A01).

export async function createPlant(db: Db, ownerId: string, input: NewPlant): Promise<Plant> {
  const [row] = await db
    .insert(plants)
    .values({ ...input, ownerId })
    .returning();
  return row;
}

export async function listPlants(db: Db, ownerId: string): Promise<Plant[]> {
  return db.select().from(plants).where(eq(plants.ownerId, ownerId)).orderBy(asc(plants.createdAt));
}

export async function getPlant(db: Db, ownerId: string, plantId: string): Promise<Plant | null> {
  if (!isUuid(plantId)) return null;
  const [row] = await db
    .select()
    .from(plants)
    .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId)));
  return row ?? null;
}

export async function updatePlant(
  db: Db,
  ownerId: string,
  plantId: string,
  patch: Partial<NewPlant>,
): Promise<Plant | null> {
  if (!isUuid(plantId)) return null;
  const [row] = await db
    .update(plants)
    .set(patch)
    .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId)))
    .returning();
  return row ?? null;
}

export async function deletePlant(db: Db, ownerId: string, plantId: string): Promise<boolean> {
  if (!isUuid(plantId)) return false;
  const rows = await db
    .delete(plants)
    .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId)))
    .returning({ id: plants.id });
  return rows.length > 0;
}
