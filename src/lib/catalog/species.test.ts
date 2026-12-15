import { describe, expect, it } from "vitest";
import { CARE_CATEGORIES, CARE_CATEGORY_IDS, type CareCategoryId } from "./categories";
import { getSpecies, resolveCareProfile, SPECIES } from "./species";

describe("AC2 — 30 species mapped to a care category", () => {
  it("lists the 30 species from the research", () => {
    expect(SPECIES).toHaveLength(30);
  });

  it("has unique kebab-case ids", () => {
    const ids = SPECIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("maps every species to a valid category", () => {
    for (const s of SPECIES) expect(CARE_CATEGORY_IDS).toContain(s.categoryId);
  });

  it("matches the research's count per category (5/3/9/5/4/4)", () => {
    const counts = CARE_CATEGORY_IDS.map((c) => SPECIES.filter((s) => s.categoryId === c).length);
    expect(counts).toEqual([5, 3, 9, 5, 4, 4]);
  });

  it("only the snake plant and umbrella tree override their category", () => {
    const overridden = SPECIES.filter((s) => s.override).map((s) => [s.id, s.override]);
    expect(overridden).toEqual([
      ["snake-plant", { soil: "cactus" }],
      ["umbrella-tree", { preference: "dry" }],
    ]);
  });

  it("getSpecies finds by id and returns undefined for unknown ids", () => {
    expect(getSpecies("golden-pothos")).toMatchObject({
      commonName: "Golden pothos",
      botanicalName: "Epipremnum aureum",
      categoryId: "tropical-foliage",
    });
    expect(getSpecies("triffid")).toBeUndefined();
  });
});

describe("AC2 — resolveCareProfile: species overrides win over the category", () => {
  it.each([
    ["golden-pothos", "tropical-foliage", "average", "standard"],
    ["calathea", "prayer-plants", "moist", "peat"],
    ["snake-plant", "low-light-drought", "dry", "cactus"],
  ] as const)("sample plant %s → %s, %s, %s soil", (speciesId, categoryId, preference, soil) => {
    expect(resolveCareProfile({ speciesId, categoryId: "ferns" })).toMatchObject({ categoryId, preference, soil });
  });

  it("uses the species' own category, ignoring the input categoryId", () => {
    const p = resolveCareProfile({ speciesId: "calathea", categoryId: "cacti-succulents" });
    const c = CARE_CATEGORIES["prayer-plants"];
    expect(p).toEqual({
      categoryId: "prayer-plants",
      preference: c.preference,
      soil: c.defaultSoil,
      repotEveryMonths: c.repotEveryMonths,
      fertilizeEveryWeeks: c.fertilizeEveryWeeks,
      light: c.light,
    });
  });

  it("applies the umbrella tree's watering override but keeps its category soil", () => {
    expect(resolveCareProfile({ speciesId: "umbrella-tree", categoryId: "ficus-bright" })).toMatchObject({
      categoryId: "ficus-bright",
      preference: "dry",
      soil: "standard",
      repotEveryMonths: 24,
      fertilizeEveryWeeks: 6,
    });
  });

  it("'Other' (no species) uses the chosen category's defaults", () => {
    for (const categoryId of CARE_CATEGORY_IDS) {
      const c = CARE_CATEGORIES[categoryId];
      expect(resolveCareProfile({ speciesId: null, categoryId })).toEqual({
        categoryId,
        preference: c.preference,
        soil: c.defaultSoil,
        repotEveryMonths: c.repotEveryMonths,
        fertilizeEveryWeeks: c.fertilizeEveryWeeks,
        light: c.light,
      });
    }
  });

  it("rejects an unknown species or category with a RangeError naming it", () => {
    expect(() => resolveCareProfile({ speciesId: "triffid", categoryId: "ferns" })).toThrow(RangeError);
    expect(() => resolveCareProfile({ speciesId: "triffid", categoryId: "ferns" })).toThrow(/speciesId/);
    expect(() => resolveCareProfile({ speciesId: null, categoryId: "orchids" as CareCategoryId })).toThrow(
      /categoryId/,
    );
  });
});
