import type { CareEvent, DayRange } from "./care-event";
import type { IsoDate } from "./dates";

export type ScheduleInput = {
  today: IsoDate;
  arrivedOn: IsoDate;
  events: CareEvent[];
  /** Watering range in days, already calibrated with adjustPrediction. */
  prediction: DayRange;
  fertilizeEveryWeeks: number;
  repotEveryMonths: number;
};

export type CareSchedule = {
  water: { lastOn: IsoDate | null; earliestOn: IsoDate; latestOn: IsoDate };
  fertilize: { lastOn: IsoDate | null; dueOn: IsoDate };
  repot: { lastOn: IsoDate | null; dueOn: IsoDate };
};

/** Next watering window and fertilize / repot due dates from the plant's care log. */
export function computeSchedule(input: ScheduleInput): CareSchedule {
  throw new Error(`not implemented: computeSchedule(${input.today})`);
}
