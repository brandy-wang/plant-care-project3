import { describe, expect, it } from "vitest";
import { SOIL_TYPES, WATERING_PREFERENCES } from "@/lib/model";
import { CARE_CATEGORIES, CARE_CATEGORY_IDS } from "./categories";

describe("AC1 — six care categories (docs/research/care-categories.md)", () => {
  it("has exactly the six categories C1–C6, in order", () => {
    expect(CARE_CATEGORY_IDS).toEqual([
      "cacti-succulents",
      "low-light-drought",
      "tropical-foliage",
      "ficus-bright",
      "ferns",
      "prayer-plants",
    ]);
    expect(Object.keys(CARE_CATEGORIES).sort()).toEqual([...CARE_CATEGORY_IDS].sort());
  });

  it("keys every category by its own id", () => {
    for (const id of CARE_CATEGORY_IDS) expect(CARE_CATEGORIES[id].id).toBe(id);
  });

  it("uses the agreed labels", () => {
    expect(CARE_CATEGORY_IDS.map((id) => CARE_CATEGORIES[id].label)).toEqual([
      "Cacti & succulents",
      "Drought-tolerant, low light",
      "Tropical foliage",
      "Ficus & bright-light trees",
      "Ferns",
      "Prayer plants & moisture lovers",
    ]);
  });

  it("sets watering preference and default soil from the research table", () => {
    const rows = CARE_CATEGORY_IDS.map((id) => [CARE_CATEGORIES[id].preference, CARE_CATEGORIES[id].defaultSoil]);
    expect(rows).toEqual([
      ["dry", "cactus"],
      ["dry", "standard"],
      ["average", "standard"],
      ["average", "standard"],
      ["moist", "peat"],
      ["moist", "peat"],
    ]);
  });

  it("converts repot years to months and keeps fertilize weeks as given", () => {
    expect(CARE_CATEGORY_IDS.map((id) => CARE_CATEGORIES[id].repotEveryMonths)).toEqual([36, 36, 24, 24, 24, 24]);
    expect(CARE_CATEGORY_IDS.map((id) => CARE_CATEGORIES[id].fertilizeEveryWeeks)).toEqual([12, 12, 8, 6, 8, 6]);
    expect(CARE_CATEGORIES.ferns.note).toMatch(/half strength/i);
  });

  it("sets the light min and target DLI bands", () => {
    expect(CARE_CATEGORY_IDS.map((id) => CARE_CATEGORIES[id].light)).toEqual([
      { minDli: 1.7, targetDli: [4.3, 8.6] },
      { minDli: 0.6, targetDli: [1.7, 4.3] },
      { minDli: 0.6, targetDli: [1.7, 4.3] },
      { minDli: 1.7, targetDli: [4.3, 8.6] },
      { minDli: 0.9, targetDli: [1.7, 4.3] },
      { minDli: 0.9, targetDli: [1.7, 4.3] },
    ]);
  });

  it("every category is internally consistent", () => {
    for (const id of CARE_CATEGORY_IDS) {
      const c = CARE_CATEGORIES[id];
      expect(WATERING_PREFERENCES).toContain(c.preference);
      expect(SOIL_TYPES).toContain(c.defaultSoil);
      expect(c.light.minDli).toBeLessThanOrEqual(c.light.targetDli[0]);
      expect(c.light.targetDli[0]).toBeLessThan(c.light.targetDli[1]);
      expect(c.shortLabel.length).toBeGreaterThan(0);
      expect(["cactus", "snake", "leaf", "tree", "fern", "prayer"]).toContain(c.icon);
    }
  });
});
