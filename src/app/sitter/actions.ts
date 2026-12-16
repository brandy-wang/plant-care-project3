"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/lib/auth/session";
import { getDb, SITTER_CARE_KINDS } from "@/lib/db";
import { recordSitterCare } from "@/lib/plants/record-care";
import { todayIn } from "@/lib/plants/today";

const taskSchema = z.object({ plantId: z.uuid(), kind: z.enum(SITTER_CARE_KINDS) });

/**
 * "Done" / "Soil still wet" from the sitter's today view. Sitter id from the session; the data layer only lets
 * them log on a plant shared with them today (OWASP A01). Always dated today.
 */
export async function logSitterTask(formData: FormData): Promise<void> {
  const sitterId = await requireUserId();
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await recordSitterCare(await getDb(), sitterId, parsed.data.plantId, parsed.data.kind, todayIn());
  revalidatePath("/sitter");
}
