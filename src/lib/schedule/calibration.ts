import type { DayRange } from "./care-event";

/**
 * One logged check against the prediction that was current at the time:
 * "water" = the owner watered after `daysSinceLastWatering` days,
 * "soil_wet" = the soil was still wet after `daysSinceLastWatering` days.
 */
export type Observation = {
  kind: "water" | "soil_wet";
  daysSinceLastWatering: number;
  predicted: DayRange;
};

/** Per-plant multiplier for the predicted range, learned from the owner's logs; 1 = no adjustment. */
export function calibrationFactor(observations: Observation[]): number {
  throw new Error(`not implemented: calibrationFactor(${observations.length})`);
}
