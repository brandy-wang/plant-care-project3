import type { Share } from "@/lib/db/schema";

export type InviteProblem = "unknown" | "revoked" | "expired" | "used" | "own-invite";
export type InviteCheck = { ok: true } | { ok: false; problem: InviteProblem };
export type CheckableShare = Pick<Share, "ownerId" | "sitterId" | "endsOn" | "revokedAt">;

export function checkInvite(_share: CheckableShare | null, _ctx: { userId: string | null; today: string }): InviteCheck {
  throw new Error("not implemented");
}
