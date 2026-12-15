/** Calendar date as an ISO string, "YYYY-MM-DD" (no time zone). */
export type IsoDate = string;

/** The date `n` calendar days after `iso` (negative `n` goes back). */
export function addDays(iso: IsoDate, n: number): IsoDate {
  throw new Error(`not implemented: addDays(${iso}, ${n})`);
}

/** Whole calendar days from `fromIso` to `toIso` (negative when `toIso` is earlier). */
export function daysBetween(fromIso: IsoDate, toIso: IsoDate): number {
  throw new Error(`not implemented: daysBetween(${fromIso}, ${toIso})`);
}
