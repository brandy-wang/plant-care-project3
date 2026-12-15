import type { CareCategoryId } from "@/lib/catalog/categories";
import { resolveCareProfile, type CareProfile } from "@/lib/catalog/species";
import { predictWatering, type SoilType, type WateringPrediction } from "@/lib/model";
import { estimateDli, type DliEstimate, type WindowDirection, type WindowDistance } from "@/lib/model/window-light";

/** The stored plant fields the model needs (a subset of the plants table). */
export type PlantModelInput = {
  speciesId: string | null;
  categoryId: string;
  windowDirection: string | null;
  windowDistance: string | null;
  luxReading: number | null;
  potDiameterCm: number;
  soil: string;
  tempC: number;
  rhPct: number;
  latitudeDeg: number;
};

export type PlantPrediction = { profile: CareProfile; light: DliEstimate; prediction: WateringPrediction };

/** When the window wasn't given, assume a dim spot: about 1 m from a north window. */
const FALLBACK_DIRECTION: WindowDirection = "N";
const FALLBACK_DISTANCE: WindowDistance = "near";

/** Everything the UI shows about a plant's watering, computed by the tested model for `isoDate`. */
export function predictForPlant(plant: PlantModelInput, isoDate: string): PlantPrediction {
  const profile = resolveCareProfile({ speciesId: plant.speciesId, categoryId: plant.categoryId as CareCategoryId });
  const light = estimateDli({
    direction: (plant.windowDirection ?? FALLBACK_DIRECTION) as WindowDirection,
    distance: (plant.windowDistance ?? FALLBACK_DISTANCE) as WindowDistance,
    latitudeDeg: plant.latitudeDeg,
    isoDate,
    luxReading: plant.luxReading ?? undefined,
  });
  const prediction = predictWatering(
    { potDiameterCm: plant.potDiameterCm, soil: plant.soil as SoilType, preference: profile.preference },
    { tempC: plant.tempC, rhPct: plant.rhPct, dli: light.dli },
  );
  return { profile, light, prediction };
}
