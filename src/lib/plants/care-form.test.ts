import { describe, expect, it } from "vitest";
import { parseCareForm } from "./care-form";

const ctx = { today: "2026-12-15", arrivedOn: "2026-11-01" };

describe("parseCareForm", () => {
  it("accepts each kind of care for today", () => {
    for (const kind of ["water", "soil_wet", "fertilize", "repot"]) {
      expect(parseCareForm({ kind, on: "2026-12-15" }, ctx)).toMatchObject({
        ok: true,
        event: { kind, on: "2026-12-15" },
      });
    }
  });

  it("accepts a past date on or after arrival, rejects future dates and dates before arrival", () => {
    expect(parseCareForm({ kind: "water", on: "2026-11-01" }, ctx).ok).toBe(true);
    expect(parseCareForm({ kind: "water", on: "2026-12-16" }, ctx)).toMatchObject({
      ok: false,
      errors: { on: expect.any(String) },
    });
    expect(parseCareForm({ kind: "water", on: "2026-10-31" }, ctx)).toMatchObject({
      ok: false,
      errors: { on: expect.any(String) },
    });
  });

  it("keeps a new pot size only for repotting, within 5–60 cm", () => {
    expect(parseCareForm({ kind: "repot", on: "2026-12-15", newPotDiameterCm: "18" }, ctx)).toMatchObject({
      event: { newPotDiameterCm: 18 },
    });
    expect(parseCareForm({ kind: "repot", on: "2026-12-15", newPotDiameterCm: "" }, ctx)).toMatchObject({
      event: { newPotDiameterCm: undefined },
    });
    expect(parseCareForm({ kind: "water", on: "2026-12-15", newPotDiameterCm: "18" }, ctx)).toMatchObject({
      event: { newPotDiameterCm: undefined },
    });
    expect(parseCareForm({ kind: "repot", on: "2026-12-15", newPotDiameterCm: "99" }, ctx).ok).toBe(false);
  });

  it("rejects unknown kinds and malformed dates", () => {
    expect(parseCareForm({ kind: "prune", on: "2026-12-15" }, ctx).ok).toBe(false);
    expect(parseCareForm({ kind: "water", on: "15/12/2026" }, ctx).ok).toBe(false);
  });

  it("rejects a calendar date that doesn't exist as a field error", () => {
    expect(parseCareForm({ kind: "water", on: "2026-11-31" }, ctx)).toMatchObject({
      ok: false,
      errors: { on: expect.any(String) },
    });
  });
});
