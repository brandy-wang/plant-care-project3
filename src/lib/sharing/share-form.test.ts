import { describe, expect, it } from "vitest";
import { MAX_SHARE_DAYS, parseShareForm } from "./share-form";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const NOT_MINE = "33333333-3333-4333-8333-333333333333";
const ctx = { today: "2026-12-16", ownedPlantIds: [P1, P2] };

describe("AC3 — share form (zod)", () => {
  it("accepts owned plants and dates from today, deduping plant ids", () => {
    expect(parseShareForm({ plantIds: [P1, P2, P1], from: "2026-12-16", until: "2026-12-20" }, ctx)).toEqual({
      ok: true,
      share: { plantIds: [P1, P2], startsOn: "2026-12-16", endsOn: "2026-12-20" },
    });
  });

  it("accepts a single plant id given as a string (one checkbox ticked)", () => {
    const result = parseShareForm({ plantIds: P1, from: "2026-12-17", until: "2026-12-17" }, ctx);
    expect(result).toEqual({ ok: true, share: { plantIds: [P1], startsOn: "2026-12-17", endsOn: "2026-12-17" } });
  });

  it("needs at least one plant", () => {
    const result = parseShareForm({ from: "2026-12-16", until: "2026-12-20" }, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.plantIds).toBeDefined();
    expect(parseShareForm({ plantIds: [], from: "2026-12-16", until: "2026-12-20" }, ctx).ok).toBe(false);
  });

  it("rejects a plant id the owner doesn't own", () => {
    const result = parseShareForm({ plantIds: [P1, NOT_MINE], from: "2026-12-16", until: "2026-12-20" }, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.plantIds).toBeDefined();
  });

  it("needs real calendar dates", () => {
    const result = parseShareForm({ plantIds: [P1], from: "2026-02-30", until: "nope" }, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.from).toBeDefined();
      expect(result.errors.until).toBeDefined();
    }
  });

  it("from can't be before today", () => {
    const result = parseShareForm({ plantIds: [P1], from: "2026-12-15", until: "2026-12-20" }, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.from).toBeDefined();
  });

  it("until can't be before from", () => {
    const result = parseShareForm({ plantIds: [P1], from: "2026-12-20", until: "2026-12-19" }, ctx);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.until).toBeDefined();
  });

  it(`a share lasts at most ${MAX_SHARE_DAYS} days, counting both ends`, () => {
    // 2026-12-16 … 2027-02-13 is 60 days inclusive; one more day is 61.
    expect(parseShareForm({ plantIds: [P1], from: "2026-12-16", until: "2027-02-13" }, ctx).ok).toBe(true);
    const tooLong = parseShareForm({ plantIds: [P1], from: "2026-12-16", until: "2027-02-14" }, ctx);
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.errors.until).toBeDefined();
  });
});
