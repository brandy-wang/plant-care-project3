"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { recordOwnerCare } from "@/lib/plants/record-care";
import { todayIn } from "@/lib/plants/today";

const doneSchema = z.object({ plantId: z.uuid(), kind: z.enum(["water", "fertilize", "repot"]) });

/** One-tap "Done" from the home banner. Owner from the session; plant ownership checked in the data layer. */
export async function completeTask(formData: FormData): Promise<void> {
  const ownerId = await requireUserId();
  const parsed = doneSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await recordOwnerCare(await getDb(), ownerId, parsed.data.plantId, parsed.data.kind, todayIn());
  revalidatePath("/home");
}
