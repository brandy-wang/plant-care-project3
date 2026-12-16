import type { WateringPrediction } from "@/lib/model";
import {
  adjustPrediction,
  calibrationFactor,
  computeSchedule,
  daysBetween,
  dueTasks,
  type CareEventKind,
  type CareSchedule,
  type DayRange,
  type DueTask,
  type Observation,
} from "@/lib/schedule";
import { predictForPlant, type PlantModelInput, type PlantPrediction } from "./plant-model";

/** A care event as stored, with the prediction that was current when it was logged (set on waterings). */
export type StoredCareEvent = {
  kind: CareEventKind;
  on: string;
  predictedEarliestDays: number | null;
  predictedLatestDays: number | null;
};

/**
 * Turn the care log into calibration observations, oldest first. Each watering and each "soil still wet" check
 * is compared with the model's range stored at the previous watering; events with no earlier watering, or whose
 * previous watering has no stored prediction, say nothing about the model and are skipped.
 */
export function observationsFrom(events: StoredCareEvent[]): Observation[] {
  const sorted = [...events].sort((a, b) => a.on.localeCompare(b.on));
  const observations: Observation[] = [];
  let lastWater: StoredCareEvent | null = null;
  for (const event of sorted) {
    if (event.kind !== "water" && event.kind !== "soil_wet") continue;
    const predicted: DayRange | null =
      lastWater && lastWater.predictedEarliestDays !== null && lastWater.predictedLatestDays !== null
        ? { earliestDays: lastWater.predictedEarliestDays, latestDays: lastWater.predictedLatestDays }
        : null;
    if (lastWater && predicted) {
      observations.push({ kind: event.kind, daysSinceLastWatering: daysBetween(lastWater.on, event.on), predicted });
    }
    if (event.kind === "water") lastWater = event;
  }
  return observations;
}

export type PlantStatus = Omit<PlantPrediction, "prediction"> & {
  /** The model's range before calibration, with all its factors (for the "why" view). */
  modelPrediction: WateringPrediction;
  /** The range after this plant's calibration: what the schedule uses and what gets shown. */
  prediction: DayRange;
  calibration: number;
  schedule: CareSchedule;
  tasks: DueTask[];
  /** Days from today to the start and end of the watering window (negative = already open / passed). */
  waterIn: { fromDays: number; toDays: number };
};

/** Everything the home and plant screens show about one plant on `today`. */
export function plantStatus(
  plant: PlantModelInput & { arrivedOn: string; addedOn?: string },
  events: StoredCareEvent[],
  today: string,
): PlantStatus {
  const { profile, light, prediction: modelPrediction } = predictForPlant(plant, today);
  const calibration = calibrationFactor(observationsFrom(events));
  const prediction = adjustPrediction(modelPrediction, calibration);
  // Without a care log we don't know what happened before the plant was added, so schedules start then;
  // care the owner back-dated to before that day is known, so the schedule starts at the earliest of it.
  const firstLogged = events.reduce<string | undefined>((min, e) => (!min || e.on < min ? e.on : min), undefined);
  let trackedFrom = plant.addedOn && plant.addedOn > plant.arrivedOn ? plant.addedOn : plant.arrivedOn;
  if (firstLogged && firstLogged < trackedFrom)
    trackedFrom = firstLogged < plant.arrivedOn ? plant.arrivedOn : firstLogged;
  const scheduleStart = trackedFrom <= today ? trackedFrom : today;
  const schedule = computeSchedule({
    today,
    arrivedOn: scheduleStart,
    events: events.map(({ kind, on }) => ({ kind, on })),
    prediction,
    fertilizeEveryWeeks: profile.fertilizeEveryWeeks,
    repotEveryMonths: profile.repotEveryMonths,
  });
  return {
    profile,
    light,
    modelPrediction,
    prediction,
    calibration,
    schedule,
    tasks: dueTasks(schedule, today),
    waterIn: {
      fromDays: daysBetween(today, schedule.water.earliestOn),
      toDays: daysBetween(today, schedule.water.latestOn),
    },
  };
}
