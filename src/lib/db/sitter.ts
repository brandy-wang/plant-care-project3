import type { Db } from "./client";
import type { CareEventRow, Plant } from "./schema";

export type SitterPlant = { plant: Plant; ownerId: string; endsOn: string; events: CareEventRow[] };

export async function listSitterPlants(_db: Db, _sitterId: string, _today: string): Promise<SitterPlant[]> {
  throw new Error("not implemented");
}
