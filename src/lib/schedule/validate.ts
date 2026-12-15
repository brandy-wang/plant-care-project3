import type { DayRange } from "./care-event";

/** Throws a RangeError naming the parameter unless `value` is a whole number ≥ 1. */
export function assertPositiveInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a whole number ≥ 1, got ${value}`);
  }
}

/** Throws a RangeError naming the field unless 1 ≤ earliestDays ≤ latestDays, both whole days. */
export function assertDayRange(name: string, range: DayRange): void {
  assertPositiveInteger(`${name}.earliestDays`, range.earliestDays);
  if (!Number.isInteger(range.latestDays) || range.latestDays < range.earliestDays) {
    throw new RangeError(
      `${name}.latestDays must be a whole number ≥ earliestDays (${range.earliestDays}), got ${range.latestDays}`,
    );
  }
}
