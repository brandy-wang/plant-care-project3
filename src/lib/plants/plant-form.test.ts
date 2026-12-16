import { describe, expect, it } from "vitest";
import { parsePlantForm } from "./plant-form";

const TODAY = "2026-12-15";
const valid = {
  speciesId: "golden-pothos",
  categoryId: "",
  nickname: "Planty",
  windowDirection: "E",
  windowDistance: "near",
  luxReading: "",
  potDiameterCm: "15",
  soil: "standard",
  arrivedOn: "2026-12-01",
};

describe("parsePlantForm", () => {
  it("turns valid form fields into a plant with the species' category", () => {
    const result = parsePlantForm(valid, TODAY);
    expect(result).toEqual({
      ok: true,
      plant: {
        nickname: "Planty",
        speciesId: "golden-pothos",
        categoryId: "tropical-foliage",
        windowDirection: "E",
        windowDistance: "near",
        luxReading: null,
        potDiameterCm: 15,
        soil: "standard",
        arrivedOn: "2026-12-01",
      },
    });
  });

  it("uses the species' common name when the nickname is blank, and trims it", () => {
    expect(parsePlantForm({ ...valid, nickname: "   " }, TODAY)).toMatchObject({
      plant: { nickname: "Golden pothos" },
    });
    expect(parsePlantForm({ ...valid, nickname: "  Sid " }, TODAY)).toMatchObject({ plant: { nickname: "Sid" } });
  });

  it("with species 'other' requires a care category", () => {
    const other = { ...valid, speciesId: "other", nickname: "Mystery" };
    expect(parsePlantForm(other, TODAY)).toMatchObject({ ok: false, errors: { categoryId: expect.any(String) } });
    expect(parsePlantForm({ ...other, categoryId: "ferns" }, TODAY)).toMatchObject({
      ok: true,
      plant: { speciesId: null, categoryId: "ferns" },
    });
  });

  it("accepts an optional phone lux reading", () => {
    expect(parsePlantForm({ ...valid, luxReading: "1200" }, TODAY)).toMatchObject({ plant: { luxReading: 1200 } });
  });

  it("rejects unknown species, out-of-range pots, bad window values, future arrival dates", () => {
    const bad = parsePlantForm(
      {
        ...valid,
        speciesId: "triffid",
        potDiameterCm: "200",
        windowDirection: "UP",
        windowDistance: "moon",
        arrivedOn: "2027-01-01",
        luxReading: "-5",
      },
      TODAY,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(Object.keys(bad.errors).sort()).toEqual(
        ["arrivedOn", "luxReading", "potDiameterCm", "speciesId", "windowDirection", "windowDistance"].sort(),
      );
    }
  });

  it("rejects a nickname longer than 40 characters", () => {
    expect(parsePlantForm({ ...valid, nickname: "x".repeat(41) }, TODAY)).toMatchObject({
      ok: false,
      errors: { nickname: expect.any(String) },
    });
  });

  it("rejects a calendar date that doesn't exist as a field error, not a database error", () => {
    for (const arrivedOn of ["2026-02-30", "2026-13-01", "2026-04-31"]) {
      expect(parsePlantForm({ ...valid, arrivedOn }, TODAY)).toMatchObject({
        ok: false,
        errors: { arrivedOn: expect.any(String) },
      });
    }
  });
});
