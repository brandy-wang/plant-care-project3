"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserId } from "@/lib/auth/session";
import { deletePlant, getDb, getPlant, updatePlant } from "@/lib/db";
import { parseCareForm } from "@/lib/plants/care-form";
import { parsePlantForm } from "@/lib/plants/plant-form";
import { recordOwnerCare } from "@/lib/plants/record-care";
import { todayIn } from "@/lib/plants/today";

export type FormState = { errors: Partial<Record<string, string>>; saved?: boolean };

const plantIdSchema = z.uuid();

/** Log care on the owner's plant (any date from arrival to today). */
export async function logCare(_prev: FormState, formData: FormData): Promise<FormState> {
  const ownerId = await requireUserId();
  const plantId = plantIdSchema.safeParse(formData.get("plantId"));
  if (!plantId.success) return { errors: { form: "Unknown plant" } };
  const db = await getDb();
  const plant = await getPlant(db, ownerId, plantId.data);
  if (!plant) return { errors: { form: "Unknown plant" } };
  const parsed = parseCareForm(Object.fromEntries(formData), { today: todayIn(), arrivedOn: plant.arrivedOn });
  if (!parsed.ok) return { errors: parsed.errors };
  const { kind, on, newPotDiameterCm } = parsed.event;
  await recordOwnerCare(db, ownerId, plant.id, kind, on, { newPotDiameterCm });
  revalidatePath(`/plants/${plant.id}`);
  revalidatePath("/home");
  return { errors: {}, saved: true };
}

/** Save edits to the owner's plant. */
export async function editPlant(_prev: FormState, formData: FormData): Promise<FormState> {
  const ownerId = await requireUserId();
  const plantId = plantIdSchema.safeParse(formData.get("plantId"));
  if (!plantId.success) return { errors: { form: "Unknown plant" } };
  const parsed = parsePlantForm(Object.fromEntries(formData), todayIn());
  if (!parsed.ok) return { errors: parsed.errors };
  const updated = await updatePlant(await getDb(), ownerId, plantId.data, parsed.plant);
  if (!updated) return { errors: { form: "Unknown plant" } };
  revalidatePath("/home");
  redirect(`/plants/${updated.id}`);
}

/** Delete the owner's plant and its care log. */
export async function removePlant(formData: FormData): Promise<void> {
  const ownerId = await requireUserId();
  const plantId = plantIdSchema.safeParse(formData.get("plantId"));
  if (plantId.success) await deletePlant(await getDb(), ownerId, plantId.data);
  revalidatePath("/home");
  redirect("/home");
}
