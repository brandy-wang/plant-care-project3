import type { SoilType, WateringPreference } from "@/lib/model";
import { CARE_CATEGORIES, CARE_CATEGORY_IDS, type CareCategory, type CareCategoryId } from "./categories";

export type CareProfile = {
  categoryId: CareCategoryId;
  preference: WateringPreference;
  /** Default soil; the owner may still pick another. */
  soil: SoilType;
  repotEveryMonths: number;
  fertilizeEveryWeeks: number;
  light: CareCategory["light"];
};

export type Species = {
  /** Kebab-case slug of the common name; stable, other tables key on it. */
  id: string;
  commonName: string;
  botanicalName: string;
  categoryId: CareCategoryId;
  /** Where the sources justify departing from the category default. */
  override?: { soil?: SoilType; preference?: WateringPreference };
};

/** The 30 species of docs/research/care-categories.md#4-species--category-30-species. */
export const SPECIES: readonly Species[] = [
  // C1 Cacti & succulents
  { id: "aloe-vera", commonName: "Aloe vera", botanicalName: "Aloe vera", categoryId: "cacti-succulents" },
  { id: "jade-plant", commonName: "Jade plant", botanicalName: "Crassula ovata", categoryId: "cacti-succulents" },
  { id: "burros-tail", commonName: "Burro's tail", botanicalName: "Sedum morganianum", categoryId: "cacti-succulents" },
  {
    id: "pincushion-cactus",
    commonName: "Pincushion cactus",
    botanicalName: "Mammillaria spp.",
    categoryId: "cacti-succulents",
  },
  { id: "wax-plant", commonName: "Wax plant", botanicalName: "Hoya carnosa", categoryId: "cacti-succulents" },
  // C2 Drought-tolerant, low light
  {
    id: "snake-plant",
    commonName: "Snake plant",
    botanicalName: "Dracaena trifasciata",
    categoryId: "low-light-drought",
    override: { soil: "cactus" },
  },
  { id: "zz-plant", commonName: "ZZ plant", botanicalName: "Zamioculcas zamiifolia", categoryId: "low-light-drought" },
  {
    id: "baby-rubber-plant",
    commonName: "Baby rubber plant",
    botanicalName: "Peperomia obtusifolia",
    categoryId: "low-light-drought",
  },
  // C3 Tropical foliage
  {
    id: "golden-pothos",
    commonName: "Golden pothos",
    botanicalName: "Epipremnum aureum",
    categoryId: "tropical-foliage",
  },
  {
    id: "heartleaf-philodendron",
    commonName: "Heartleaf philodendron",
    botanicalName: "Philodendron hederaceum",
    categoryId: "tropical-foliage",
  },
  { id: "monstera", commonName: "Monstera", botanicalName: "Monstera deliciosa", categoryId: "tropical-foliage" },
  {
    id: "arrowhead-vine",
    commonName: "Arrowhead vine",
    botanicalName: "Syngonium podophyllum",
    categoryId: "tropical-foliage",
  },
  { id: "dumb-cane", commonName: "Dumb cane", botanicalName: "Dieffenbachia spp.", categoryId: "tropical-foliage" },
  {
    id: "chinese-evergreen",
    commonName: "Chinese evergreen",
    botanicalName: "Aglaonema spp.",
    categoryId: "tropical-foliage",
  },
  {
    id: "spider-plant",
    commonName: "Spider plant",
    botanicalName: "Chlorophytum comosum",
    categoryId: "tropical-foliage",
  },
  { id: "corn-plant", commonName: "Corn plant", botanicalName: "Dracaena fragrans", categoryId: "tropical-foliage" },
  {
    id: "parlor-palm",
    commonName: "Parlor palm",
    botanicalName: "Chamaedorea elegans",
    categoryId: "tropical-foliage",
  },
  // C4 Ficus & bright-light trees
  { id: "fiddle-leaf-fig", commonName: "Fiddle-leaf fig", botanicalName: "Ficus lyrata", categoryId: "ficus-bright" },
  { id: "rubber-plant", commonName: "Rubber plant", botanicalName: "Ficus elastica", categoryId: "ficus-bright" },
  { id: "weeping-fig", commonName: "Weeping fig", botanicalName: "Ficus benjamina", categoryId: "ficus-bright" },
  {
    id: "umbrella-tree",
    commonName: "Umbrella tree",
    botanicalName: "Schefflera arboricola",
    categoryId: "ficus-bright",
    override: { preference: "dry" },
  },
  { id: "croton", commonName: "Croton", botanicalName: "Codiaeum variegatum", categoryId: "ficus-bright" },
  // C5 Ferns
  {
    id: "boston-fern",
    commonName: "Boston fern",
    botanicalName: "Nephrolepis exaltata 'Bostoniensis'",
    categoryId: "ferns",
  },
  { id: "birds-nest-fern", commonName: "Bird's nest fern", botanicalName: "Asplenium nidus", categoryId: "ferns" },
  { id: "maidenhair-fern", commonName: "Maidenhair fern", botanicalName: "Adiantum spp.", categoryId: "ferns" },
  { id: "asparagus-fern", commonName: "Asparagus fern", botanicalName: "Asparagus setaceus", categoryId: "ferns" },
  // C6 Prayer plants & moisture lovers
  { id: "calathea", commonName: "Calathea", botanicalName: "Goeppertia spp.", categoryId: "prayer-plants" },
  { id: "prayer-plant", commonName: "Prayer plant", botanicalName: "Maranta leuconeura", categoryId: "prayer-plants" },
  { id: "nerve-plant", commonName: "Nerve plant", botanicalName: "Fittonia albivenis", categoryId: "prayer-plants" },
  { id: "peace-lily", commonName: "Peace lily", botanicalName: "Spathiphyllum spp.", categoryId: "prayer-plants" },
];

export function getSpecies(id: string): Species | undefined {
  return SPECIES.find((s) => s.id === id);
}

/**
 * Care defaults for a plant. With a species, its own category and overrides apply (input categoryId is ignored);
 * with `speciesId: null` ("Other") the owner's chosen category is used.
 */
export function resolveCareProfile(input: { speciesId: string | null; categoryId: CareCategoryId }): CareProfile {
  const species = input.speciesId === null ? undefined : getSpecies(input.speciesId);
  if (input.speciesId !== null && !species) {
    throw new RangeError(`speciesId must be a known species, got ${input.speciesId}`);
  }
  const categoryId = species?.categoryId ?? input.categoryId;
  if (!CARE_CATEGORY_IDS.includes(categoryId)) {
    throw new RangeError(`categoryId must be one of ${CARE_CATEGORY_IDS.join(", ")}, got ${categoryId}`);
  }
  const category = CARE_CATEGORIES[categoryId];
  return {
    categoryId,
    preference: species?.override?.preference ?? category.preference,
    soil: species?.override?.soil ?? category.defaultSoil,
    repotEveryMonths: category.repotEveryMonths,
    fertilizeEveryWeeks: category.fertilizeEveryWeeks,
    light: { minDli: category.light.minDli, targetDli: [...category.light.targetDli] },
  };
}
