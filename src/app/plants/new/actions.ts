"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUserId } from "@/lib/auth/session";
import { createPlant, getDb } from "@/lib/db";
import { parsePlantForm } from "@/lib/plants/plant-form";
import { todayIn } from "@/lib/plants/today";

export type AddPlantState = { errors: Partial<Record<string, string>> };

/** Create a plant for the signed-in owner. The owner id comes from the session, never the form (OWASP A01). */
export async function addPlant(_prev: AddPlantState, formData: FormData): Promise<AddPlantState> {
  const ownerId = await requireUserId();
  const result = parsePlantForm(Object.fromEntries(formData), todayIn());
  if (!result.ok) return { errors: result.errors };
  const plant = await createPlant(await getDb(), ownerId, result.plant);
  revalidatePath("/home");
  redirect(`/plants/${plant.id}`);
}
