import type { IsoDate } from "./dates";

/** What an owner or sitter can log for a plant. "soil_wet" = checked the soil, still too wet to water. */
export const CARE_EVENT_KINDS = ["water", "soil_wet", "fertilize", "repot"] as const;
export type CareEventKind = (typeof CARE_EVENT_KINDS)[number];

export type CareEvent = { kind: CareEventKind; on: IsoDate };

/** Care tasks the schedule can ask for ("soil_wet" is an observation, not a task). */
export type TaskKind = "water" | "fertilize" | "repot";

/** A watering range in days, as returned by predictWatering (or after calibration). */
export type DayRange = { earliestDays: number; latestDays: number };
