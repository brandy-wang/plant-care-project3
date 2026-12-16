import type { Share } from "@/lib/db/schema";

export type InviteProblem = "unknown" | "revoked" | "expired" | "used" | "own-invite";
export type InviteCheck = { ok: true } | { ok: false; problem: InviteProblem };
export type CheckableShare = Pick<Share, "ownerId" | "sitterId" | "endsOn" | "revokedAt">;

/**
 * Decides whether an invite can be viewed or accepted. Checks run in a fixed order:
 * unknown → revoked → expired → own-invite → used. Dates are ISO `YYYY-MM-DD`, so string
 * comparison is calendar order; the end date itself is still valid.
 */
export function checkInvite(share: CheckableShare | null, ctx: { userId: string | null; today: string }): InviteCheck {
  if (!share) return { ok: false, problem: "unknown" };
  if (share.revokedAt) return { ok: false, problem: "revoked" };
  if (ctx.today > share.endsOn) return { ok: false, problem: "expired" };
  if (ctx.userId !== null && ctx.userId === share.ownerId) return { ok: false, problem: "own-invite" };
  if (share.sitterId !== null && share.sitterId !== ctx.userId) return { ok: false, problem: "used" };
  return { ok: true };
}
