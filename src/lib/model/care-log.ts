// Care-log correction constants (docs/model-science.md#care-log-correction).
/** Only the most recent intervals count, so the model follows seasonal change. */
export const CORRECTION_WINDOW = 3;
export const MIN_LOSS_CORRECTION = 0.5;
export const MAX_LOSS_CORRECTION = 2;

export type CareEventKind = "watered" | "still-wet";

export type CareEvent = {
  /** Whole days since the plant was added. */
  day: number;
  kind: CareEventKind;
};

/** Days between consecutive "watered" events; "still-wet" checks are ignored. */
export function wateringIntervals(events: readonly CareEvent[]): number[] {
  let prevDay = 0;
  for (const e of events) {
    if (!Number.isInteger(e.day) || e.day < 0) {
      throw new RangeError(`day must be a whole number ≥ 0, got ${e.day}`);
    }
    if (e.day < prevDay) {
      throw new RangeError(`day must not go backwards, got ${e.day} after ${prevDay}`);
    }
    prevDay = e.day;
  }
  const days = events.filter((e) => e.kind === "watered").map((e) => e.day);
  const intervals: number[] = [];
  for (let i = 1; i < days.length; i++) intervals.push(days[i] - days[i - 1]);
  return intervals;
}

/**
 * Multiplier on predicted daily loss that makes the central prediction match recent intervals.
 * `stillWetAfterDays`: days since the last watering at which the soil was checked and still wet.
 */
export function lossCorrection(
  centralDays: number,
  intervals: readonly number[],
  stillWetAfterDays?: number,
): number {
  let correction = 1;
  if (intervals.length > 0) {
    const recent = intervals.slice(-CORRECTION_WINDOW);
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    correction = centralDays / mean;
  }
  if (stillWetAfterDays !== undefined) {
    if (!Number.isInteger(stillWetAfterDays) || stillWetAfterDays < 0) {
      throw new RangeError(`stillWetAfterDays must be a whole number ≥ 0, got ${stillWetAfterDays}`);
    }
    // Not dry by day e ⇒ drying takes at least e + 1 days.
    correction = Math.min(correction, centralDays / (stillWetAfterDays + 1));
  }
  return Math.min(MAX_LOSS_CORRECTION, Math.max(MIN_LOSS_CORRECTION, correction));
}
