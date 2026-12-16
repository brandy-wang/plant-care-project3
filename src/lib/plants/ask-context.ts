import type { CareEventKind, PlantContext } from "@/lib/ai/plant-context";
import { toPlantContext } from "@/lib/ai/plant-context";
import { CARE_CATEGORIES, type CareCategoryId } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import type { Plant } from "@/lib/db";
import { predictForPlant } from "./plant-model";
import type { StoredCareEvent } from "./plant-status";
import { todayIn } from "./today";

// Only waterings and soil checks tell Gemini how fast the pot dries; other care is left out.
const ASK_KINDS: Partial<Record<StoredCareEvent["kind"], CareEventKind>> = {
  water: "watered",
  soil_wet: "soil-still-wet",
};

/**
 * The Gemini context for one of the owner's plants: the same model numbers the plant page shows.
 * Built by naming fields, so the owner id and nickname (the user's own words) are never sent.
 */
export function askContextFor(plant: Plant, events: readonly StoredCareEvent[], now: Date): PlantContext {
  const { profile, light } = predictForPlant(plant, todayIn(undefined, now));
  const species = plant.speciesId ? getSpecies(plant.speciesId) : undefined;
  const category = CARE_CATEGORIES[plant.categoryId as CareCategoryId];
  return toPlantContext({
    speciesCommonName: species?.commonName ?? `Unknown species (${category.label})`,
    plant: { potDiameterCm: plant.potDiameterCm, soil: plant.soil as never, preference: profile.preference },
    env: { tempC: plant.tempC, rhPct: plant.rhPct, dli: light.dli },
    now,
    careEvents: events.flatMap((e) => {
      const kind = ASK_KINDS[e.kind];
      // Noon in Los Angeles, so "days ago" counts calendar days in the app's time zone.
      return kind ? [{ kind, at: new Date(`${e.on}T20:00:00Z`) }] : [];
    }),
  });
}
