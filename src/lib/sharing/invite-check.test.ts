import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkInvite, type CheckableShare } from "./invite-check";

const OWNER = "user_owner";
const SITTER = "user_sitter";
const OTHER = "user_other";

const open: CheckableShare = { ownerId: OWNER, sitterId: null, endsOn: "2026-12-20", revokedAt: null };
const ctx = (userId: string | null, today = "2026-12-16") => ({ userId, today });

describe("AC2 — invite checks (pure)", () => {
  it("accepts an open, unexpired invite for someone other than the owner", () => {
    expect(checkInvite(open, ctx(SITTER))).toEqual({ ok: true });
  });

  it("lets a signed-out visitor see an open invite (they sign in before accepting)", () => {
    expect(checkInvite(open, ctx(null))).toEqual({ ok: true });
  });

  it("unknown: no share for that token", () => {
    expect(checkInvite(null, ctx(SITTER))).toEqual({ ok: false, problem: "unknown" });
  });

  it("revoked: the owner stopped sharing", () => {
    const revoked = { ...open, revokedAt: new Date("2026-12-15T10:00:00Z") };
    expect(checkInvite(revoked, ctx(SITTER))).toEqual({ ok: false, problem: "revoked" });
  });

  it("expired: today is after the end date; the end date itself still works", () => {
    expect(checkInvite(open, ctx(SITTER, "2026-12-20"))).toEqual({ ok: true });
    expect(checkInvite(open, ctx(SITTER, "2026-12-21"))).toEqual({ ok: false, problem: "expired" });
  });

  it("used: already accepted by another user", () => {
    const accepted = { ...open, sitterId: SITTER };
    expect(checkInvite(accepted, ctx(OTHER))).toEqual({ ok: false, problem: "used" });
  });

  it("the same sitter reopening their accepted invite is fine", () => {
    const accepted = { ...open, sitterId: SITTER };
    expect(checkInvite(accepted, ctx(SITTER))).toEqual({ ok: true });
  });

  it("own-invite: the owner can't accept their own link (wrong owner)", () => {
    expect(checkInvite(open, ctx(OWNER))).toEqual({ ok: false, problem: "own-invite" });
  });

  it("checks in a fixed order: unknown, revoked, expired, own-invite, used", () => {
    const everythingWrong = { ...open, sitterId: OTHER, revokedAt: new Date("2026-12-15T00:00:00Z") };
    expect(checkInvite(everythingWrong, ctx(OWNER, "2026-12-30"))).toEqual({ ok: false, problem: "revoked" });
    expect(checkInvite({ ...everythingWrong, revokedAt: null }, ctx(OWNER, "2026-12-30"))).toEqual({
      ok: false,
      problem: "expired",
    });
    expect(checkInvite({ ...everythingWrong, revokedAt: null }, ctx(OWNER))).toEqual({
      ok: false,
      problem: "own-invite",
    });
  });

  it("property: a revoked invite never passes, whoever opens it and whenever", () => {
    const date = fc.date({ min: new Date("2026-01-01"), max: new Date("2027-12-31"), noInvalidDate: true });
    fc.assert(
      fc.property(
        fc.constantFrom(OWNER, SITTER, OTHER, null),
        fc.constantFrom(null, SITTER, OTHER),
        date,
        date,
        (userId, sitterId, endsOn, today) => {
          const share = { ownerId: OWNER, sitterId, endsOn: endsOn.toISOString().slice(0, 10), revokedAt: new Date() };
          expect(checkInvite(share, ctx(userId, today.toISOString().slice(0, 10))).ok).toBe(false);
        },
      ),
    );
  });
});
