import { z } from "zod";
import { isCalendarDate } from "./iso-date";
import { CARE_CATEGORY_IDS, type CareCategoryId } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import { MAX_POT_DIAMETER_CM, MIN_POT_DIAMETER_CM, SOIL_TYPES } from "@/lib/model";
import { WINDOW_DIRECTIONS, WINDOW_DISTANCES } from "@/lib/model/window-light";
import type { NewPlant } from "@/lib/db/schema";

export const OTHER_SPECIES = "other";
const MAX_NICKNAME = 40;

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const fields = z.object({
  speciesId: z.string().refine((id) => id === OTHER_SPECIES || getSpecies(id) !== undefined, "Pick a species"),
  categoryId: z.preprocess(blankToUndefined, z.enum(CARE_CATEGORY_IDS).optional()),
  nickname: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string().max(MAX_NICKNAME, `At most ${MAX_NICKNAME} characters`),
  ),
  windowDirection: z.enum(WINDOW_DIRECTIONS, "Pick the window's direction"),
  windowDistance: z.enum(WINDOW_DISTANCES, "Pick how far it is from the window"),
  luxReading: z.preprocess(
    blankToUndefined,
    z.coerce.number().int().min(0, "Lux can't be negative").max(200_000, "That's brighter than full sun").optional(),
  ),
  potDiameterCm: z.coerce
    .number("Pot size in cm")
    .min(MIN_POT_DIAMETER_CM, `At least ${MIN_POT_DIAMETER_CM} cm`)
    .max(MAX_POT_DIAMETER_CM, `At most ${MAX_POT_DIAMETER_CM} cm`),
  soil: z.enum(SOIL_TYPES, "Pick a soil"),
  arrivedOn: z.string().refine(isCalendarDate, "Pick a date"),
});

export type PlantFormResult =
  { ok: true; plant: Required<Pick<NewPlant, PlantFormKey>> } | { ok: false; errors: Partial<Record<string, string>> };

type PlantFormKey =
  | "nickname"
  | "speciesId"
  | "categoryId"
  | "windowDirection"
  | "windowDistance"
  | "luxReading"
  | "potDiameterCm"
  | "soil"
  | "arrivedOn";

/** Validate the add/edit-plant form on the server (OWASP A03). `today` is the owner's local date. */
export function parsePlantForm(raw: Record<string, unknown>, today: string): PlantFormResult {
  const parsed = fields.safeParse(raw);
  const errors: Partial<Record<string, string>> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
  }
  if (typeof raw.arrivedOn === "string" && isCalendarDate(raw.arrivedOn) && raw.arrivedOn > today) {
    errors.arrivedOn ??= "The arrival date can't be in the future";
  }
  const species = parsed.success && parsed.data.speciesId !== OTHER_SPECIES ? getSpecies(parsed.data.speciesId) : null;
  if (parsed.success && !species && !parsed.data.categoryId) errors.categoryId = "Pick a care category";
  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };

  const data = parsed.data;
  const categoryId: CareCategoryId = species?.categoryId ?? data.categoryId!;
  return {
    ok: true,
    plant: {
      nickname: data.nickname || species?.commonName || "My plant",
      speciesId: species?.id ?? null,
      categoryId,
      windowDirection: data.windowDirection,
      windowDistance: data.windowDistance,
      luxReading: data.luxReading ?? null,
      potDiameterCm: data.potDiameterCm,
      soil: data.soil,
      arrivedOn: data.arrivedOn,
    },
  };
}
