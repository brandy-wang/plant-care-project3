import { and, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { checkInvite, type InviteCheck } from "@/lib/sharing/invite-check";
import type { Db } from "./client";
import { isUuid } from "./ids";
import { plants, sharePlants, shares, type Share } from "./schema";

export type NewShare = { tokenHash: string; plantIds: string[]; startsOn: string; endsOn: string };
export type SharedPlant = { id: string; nickname: string };
export type ShareWithPlants = Share & { plants: SharedPlant[] };

const SHA256_HEX = /^[0-9a-f]{64}$/;

/** Create an invite for some of the owner's plants. Stores only the token's hash. Null if any plant isn't theirs. */
export async function createShare(db: Db, ownerId: string, share: NewShare): Promise<Share | null> {
  const plantIds = [...new Set(share.plantIds)];
  if (plantIds.length === 0 || !plantIds.every(isUuid)) return null;
  const owned = await db
    .select({ id: plants.id })
    .from(plants)
    .where(and(eq(plants.ownerId, ownerId), inArray(plants.id, plantIds)));
  if (owned.length !== plantIds.length) return null;

  const [row] = await db
    .insert(shares)
    .values({ ownerId, tokenHash: share.tokenHash, startsOn: share.startsOn, endsOn: share.endsOn })
    .returning();
  // Neon's HTTP driver has no interactive transactions: if linking the plants fails, remove the share again.
  try {
    await db.insert(sharePlants).values(plantIds.map((plantId) => ({ shareId: row.id, plantId })));
  } catch (error) {
    await db.delete(shares).where(eq(shares.id, row.id));
    throw error;
  }
  return row;
}

async function plantsByShare(db: Db, shareIds: string[]): Promise<Map<string, SharedPlant[]>> {
  const byShare = new Map<string, SharedPlant[]>(shareIds.map((id) => [id, []]));
  if (shareIds.length === 0) return byShare;
  const rows = await db
    .select({ shareId: sharePlants.shareId, id: plants.id, nickname: plants.nickname })
    .from(sharePlants)
    .innerJoin(plants, eq(plants.id, sharePlants.plantId))
    .where(inArray(sharePlants.shareId, shareIds))
    .orderBy(plants.nickname);
  for (const { shareId, ...plant } of rows) byShare.get(shareId)?.push(plant);
  return byShare;
}

/** The share an invite link points at, with its plants' names; null for an unknown or malformed hash. */
export async function findShareByTokenHash(db: Db, tokenHash: string): Promise<ShareWithPlants | null> {
  if (!SHA256_HEX.test(tokenHash)) return null;
  const [share] = await db.select().from(shares).where(eq(shares.tokenHash, tokenHash));
  if (!share) return null;
  const byShare = await plantsByShare(db, [share.id]);
  return { ...share, plants: byShare.get(share.id) ?? [] };
}

/** Record the signed-in user as the share's sitter, once. Runs the invite checks first. */
export async function acceptShare(db: Db, sitterId: string, tokenHash: string, today: string): Promise<InviteCheck> {
  const share = SHA256_HEX.test(tokenHash)
    ? ((await db.select().from(shares).where(eq(shares.tokenHash, tokenHash)))[0] ?? null)
    : null;
  const check = checkInvite(share, { userId: sitterId, today });
  if (!check.ok || share!.sitterId === sitterId) return check;
  // Conditional update, so two people accepting at once can't both win.
  const claimed = await db
    .update(shares)
    .set({ sitterId, acceptedAt: new Date() })
    .where(
      and(
        eq(shares.id, share!.id),
        isNull(shares.revokedAt),
        gte(shares.endsOn, today),
        or(isNull(shares.sitterId), eq(shares.sitterId, sitterId)),
      ),
    )
    .returning({ id: shares.id });
  return claimed.length === 1 ? { ok: true } : { ok: false, problem: "used" };
}

/** Stop sharing. Only the share's owner can; false otherwise. */
export async function revokeShare(db: Db, ownerId: string, shareId: string): Promise<boolean> {
  if (!isUuid(shareId)) return false;
  const rows = await db
    .update(shares)
    .set({ revokedAt: new Date() })
    .where(and(eq(shares.id, shareId), eq(shares.ownerId, ownerId), isNull(shares.revokedAt)))
    .returning({ id: shares.id });
  return rows.length === 1;
}

/** The owner's current (not revoked) shares, newest first, with plant names. */
export async function listOwnerShares(db: Db, ownerId: string): Promise<ShareWithPlants[]> {
  const rows = await db
    .select()
    .from(shares)
    .where(and(eq(shares.ownerId, ownerId), isNull(shares.revokedAt)))
    .orderBy(desc(shares.createdAt));
  const byShare = await plantsByShare(
    db,
    rows.map((s) => s.id),
  );
  return rows.map((s) => ({ ...s, plants: byShare.get(s.id) ?? [] }));
}
