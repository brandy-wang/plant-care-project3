import { describe, expect, it } from "vitest";
import { CARE_CATEGORY_IDS } from "./categories";
import { getSpecies, SPECIES } from "./species";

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
