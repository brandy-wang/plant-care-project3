/** Calendar date as an ISO string, "YYYY-MM-DD" (no time zone). */
export type IsoDate = string;

const MS_PER_DAY = 86_400_000;

/** Milliseconds at UTC midnight of `iso`; UTC so daylight-saving never shifts a day. */
function toUtcMs(iso: IsoDate): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The date `n` calendar days after `iso` (negative `n` goes back). */
export function addDays(iso: IsoDate, n: number): IsoDate {
  return fromUtcMs(toUtcMs(iso) + n * MS_PER_DAY);
}

/** Whole calendar days from `fromIso` to `toIso` (negative when `toIso` is earlier). */
export function daysBetween(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.round((toUtcMs(toIso) - toUtcMs(fromIso)) / MS_PER_DAY);
}

/** The same day `n` months later, clamped to the end of a shorter month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(iso: IsoDate, n: number): IsoDate {
  const start = new Date(toUtcMs(iso));
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + n;
  // Day 0 of the following month is the last day of the target month.
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return fromUtcMs(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)));
}
