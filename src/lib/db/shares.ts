import type { InviteCheck } from "@/lib/sharing/invite-check";
import type { Db } from "./client";
import type { Share } from "./schema";

export type NewShare = { tokenHash: string; plantIds: string[]; startsOn: string; endsOn: string };
export type SharedPlant = { id: string; nickname: string };
export type ShareWithPlants = Share & { plants: SharedPlant[] };

export async function createShare(_db: Db, _ownerId: string, _share: NewShare): Promise<Share | null> {
  throw new Error("not implemented");
}
export async function findShareByTokenHash(_db: Db, _tokenHash: string): Promise<ShareWithPlants | null> {
  throw new Error("not implemented");
}
export async function acceptShare(
  _db: Db,
  _sitterId: string,
  _tokenHash: string,
  _today: string,
): Promise<InviteCheck> {
  throw new Error("not implemented");
}
export async function revokeShare(_db: Db, _ownerId: string, _shareId: string): Promise<boolean> {
  throw new Error("not implemented");
}
export async function listOwnerShares(_db: Db, _ownerId: string): Promise<ShareWithPlants[]> {
  throw new Error("not implemented");
}
