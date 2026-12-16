import type { SoilType, WateringPreference } from "@/lib/model";

export const CARE_CATEGORY_IDS = [
  "cacti-succulents",
  "low-light-drought",
  "tropical-foliage",
  "ficus-bright",
  "ferns",
  "prayer-plants",
] as const;
export type CareCategoryId = (typeof CARE_CATEGORY_IDS)[number];

export type CareCategoryIcon = "cactus" | "snake" | "leaf" | "tree" | "fern" | "prayer";

export type CareCategory = {
  id: CareCategoryId;
  label: string;
  shortLabel: string;
  preference: WateringPreference;
  defaultSoil: SoilType;
  /** Daily light integral, mol·m⁻²·d⁻¹: survival floor and preferred band. */
  light: { minDli: number; targetDli: [number, number] };
  repotEveryMonths: number;
  /** During active growth only (spring–summer). */
  fertilizeEveryWeeks: number;
  icon: CareCategoryIcon;
  note?: string;
};

const MONTHS_PER_YEAR = 12;

/** C1–C6 from docs/research/care-categories.md#recommendation (sources S1–S24 there). */
export const CARE_CATEGORIES: Readonly<Record<CareCategoryId, CareCategory>> = {
  "cacti-succulents": {
    id: "cacti-succulents",
    label: "Cacti & succulents",
    shortLabel: "Cacti",
    preference: "dry",
    defaultSoil: "cactus",
    light: { minDli: 1.7, targetDli: [4.3, 8.6] },
    repotEveryMonths: 3 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 12,
    icon: "cactus",
  },
  "low-light-drought": {
    id: "low-light-drought",
    label: "Drought-tolerant, low light",
    shortLabel: "Low light",
    preference: "dry",
    defaultSoil: "standard",
    light: { minDli: 0.6, targetDli: [1.7, 4.3] },
    repotEveryMonths: 3 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 12,
    icon: "snake",
  },
  "tropical-foliage": {
    id: "tropical-foliage",
    label: "Tropical foliage",
    shortLabel: "Tropical",
    preference: "average",
    defaultSoil: "standard",
    light: { minDli: 0.6, targetDli: [1.7, 4.3] },
    repotEveryMonths: 2 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 8,
    icon: "leaf",
  },
  "ficus-bright": {
    id: "ficus-bright",
    label: "Ficus & bright-light trees",
    shortLabel: "Ficus",
    preference: "average",
    defaultSoil: "standard",
    light: { minDli: 1.7, targetDli: [4.3, 8.6] },
    repotEveryMonths: 2 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 6,
    icon: "tree",
  },
  ferns: {
    id: "ferns",
    label: "Ferns",
    shortLabel: "Ferns",
    preference: "moist",
    defaultSoil: "peat",
    light: { minDli: 0.9, targetDli: [1.7, 4.3] },
    repotEveryMonths: 2 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 8,
    icon: "fern",
    note: "Fertilize at half strength; no direct sun.",
  },
  "prayer-plants": {
    id: "prayer-plants",
    label: "Prayer plants & moisture lovers",
    shortLabel: "Prayer plants",
    preference: "moist",
    defaultSoil: "peat",
    light: { minDli: 0.9, targetDli: [1.7, 4.3] },
    repotEveryMonths: 2 * MONTHS_PER_YEAR,
    fertilizeEveryWeeks: 6,
    icon: "prayer",
    note: "No direct sun.",
  },
};
