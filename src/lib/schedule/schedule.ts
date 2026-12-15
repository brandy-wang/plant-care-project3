import { CARE_EVENT_KINDS, type CareEvent, type CareEventKind, type DayRange } from "./care-event";
import { addDays, addMonths, assertIsoDate, type IsoDate } from "./dates";
import { assertDayRange, assertPositiveInteger } from "./validate";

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
  assertScheduleInput(input);
  const { today, arrivedOn, prediction, fertilizeEveryWeeks, repotEveryMonths } = input;
  // Future-dated or pre-arrival logs are data-entry slips; skip them rather than fail the whole page.
  const events = input.events.filter((e) => e.on >= arrivedOn && e.on <= today);
  const lastFertilize = lastOf(events, "fertilize");
  const lastRepot = lastOf(events, "repot");
  return {
    water: waterWindow(events, arrivedOn, prediction),
    fertilize: { lastOn: lastFertilize, dueOn: addDays(lastFertilize ?? arrivedOn, fertilizeEveryWeeks * 7) },
    repot: { lastOn: lastRepot, dueOn: addMonths(lastRepot ?? arrivedOn, repotEveryMonths) },
  };
}

/** Last watering (or arrival) + predicted range, pushed later by a soil-wet check made once the window opened. */
function waterWindow(events: CareEvent[], arrivedOn: IsoDate, prediction: DayRange): CareSchedule["water"] {
  const lastOn = lastOf(events, "water");
  const from = lastOn ?? arrivedOn;
  const opensOn = addDays(from, prediction.earliestDays);
  const lastWetCheck = lastOf(
    events.filter((e) => e.on >= opensOn),
    "soil_wet",
  );
  // Soil still wet on day D: not before D + 1, and the window never closes before it opens.
  const earliestOn = lastWetCheck === null ? opensOn : addDays(lastWetCheck, 1);
  const latestOn = addDays(from, prediction.latestDays);
  return { lastOn, earliestOn, latestOn: latestOn > earliestOn ? latestOn : earliestOn };
}

/** Most recent date of an event of `kind` (ISO dates sort as strings), or null. */
function lastOf(events: CareEvent[], kind: CareEventKind): IsoDate | null {
  return events.reduce<IsoDate | null>(
    (last, e) => (e.kind === kind && (last === null || e.on > last) ? e.on : last),
    null,
  );
}

function assertScheduleInput({ today, arrivedOn, events, prediction, ...intervals }: ScheduleInput): void {
  assertIsoDate("today", today);
  assertIsoDate("arrivedOn", arrivedOn);
  if (arrivedOn > today) {
    throw new RangeError(`arrivedOn must not be after today (${today}), got ${arrivedOn}`);
  }
  events.forEach((e, i) => {
    if (!CARE_EVENT_KINDS.includes(e.kind)) {
      throw new RangeError(`events[${i}].kind must be one of ${CARE_EVENT_KINDS.join(", ")}, got ${e.kind}`);
    }
    assertIsoDate(`events[${i}].on`, e.on);
  });
  assertDayRange("prediction", prediction);
  assertPositiveInteger("fertilizeEveryWeeks", intervals.fertilizeEveryWeeks);
  assertPositiveInteger("repotEveryMonths", intervals.repotEveryMonths);
}
