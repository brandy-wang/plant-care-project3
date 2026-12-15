import type { CareEvent, CareEventKind, DayRange } from "./care-event";
import { addDays, addMonths, type IsoDate } from "./dates";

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
  const { arrivedOn, events, prediction, fertilizeEveryWeeks, repotEveryMonths } = input;
  const lastWater = lastOf(events, "water");
  const from = lastWater ?? arrivedOn;
  const lastFertilize = lastOf(events, "fertilize");
  const lastRepot = lastOf(events, "repot");
  return {
    water: {
      lastOn: lastWater,
      earliestOn: addDays(from, prediction.earliestDays),
      latestOn: addDays(from, prediction.latestDays),
    },
    fertilize: { lastOn: lastFertilize, dueOn: addDays(lastFertilize ?? arrivedOn, fertilizeEveryWeeks * 7) },
    repot: { lastOn: lastRepot, dueOn: addMonths(lastRepot ?? arrivedOn, repotEveryMonths) },
  };
}

/** Most recent date of an event of `kind` (ISO dates sort as strings), or null. */
function lastOf(events: CareEvent[], kind: CareEventKind): IsoDate | null {
  return events.reduce<IsoDate | null>(
    (last, e) => (e.kind === kind && (last === null || e.on > last) ? e.on : last),
    null,
  );
}
