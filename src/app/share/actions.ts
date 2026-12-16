"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUserId } from "@/lib/auth/session";
import { createShare, getDb, listPlants, revokeShare } from "@/lib/db";
import { parseShareForm } from "@/lib/sharing/share-form";
import { newInviteToken } from "@/lib/sharing/invite-token";
import { todayIn } from "@/lib/plants/today";

export type ShareFormState = { errors: Partial<Record<string, string>>; token?: string };

/**
 * Create an invite for some of the owner's plants. The raw token goes back to the owner once, in this
 * response, so they can copy the link; only its SHA-256 hash is stored (OWASP A02).
 */
export async function createInvite(_prev: ShareFormState, formData: FormData): Promise<ShareFormState> {
  const ownerId = await requireUserId();
  const db = await getDb();
  const owned = (await listPlants(db, ownerId)).map((p) => p.id);
  const raw = { plantIds: formData.getAll("plantIds"), from: formData.get("from"), until: formData.get("until") };
  const parsed = parseShareForm(raw, { today: todayIn(), ownedPlantIds: owned });
  if (!parsed.ok) return { errors: parsed.errors };
  const { token, tokenHash } = newInviteToken();
  const share = await createShare(db, ownerId, { tokenHash, ...parsed.share });
  if (!share) return { errors: { plantIds: "Pick from your own plants" } };
  revalidatePath("/share");
  return { errors: {}, token };
}

const shareIdSchema = z.uuid();

/** Stop sharing. The data layer only revokes the signed-in owner's own share. */
export async function stopSharing(formData: FormData): Promise<void> {
  const ownerId = await requireUserId();
  const shareId = shareIdSchema.safeParse(formData.get("shareId"));
  if (shareId.success) await revokeShare(await getDb(), ownerId, shareId.data);
  revalidatePath("/share");
}
