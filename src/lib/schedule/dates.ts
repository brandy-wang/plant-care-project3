/** Calendar date as an ISO string, "YYYY-MM-DD" (no time zone). */
export type IsoDate = string;

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Milliseconds at UTC midnight of `iso`; UTC so daylight-saving never shifts a day. */
function toUtcMs(name: string, iso: IsoDate): number {
  const ms = ISO_DATE.test(iso) ? Date.parse(`${iso}T00:00:00Z`) : Number.NaN;
  // The round trip rejects impossible days such as 2026-02-30.
  if (Number.isNaN(ms) || fromUtcMs(ms) !== iso) {
    throw new RangeError(`${name} must be a calendar date "YYYY-MM-DD", got ${JSON.stringify(iso)}`);
  }
  return ms;
}

/** Throws a RangeError naming the parameter unless `iso` is a real calendar date "YYYY-MM-DD". */
export function assertIsoDate(name: string, iso: IsoDate): void {
  toUtcMs(name, iso);
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

function assertInteger(name: string, value: number): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} must be an integer, got ${value}`);
  }
}

/** The date `n` calendar days after `iso` (negative `n` goes back). */
export function addDays(iso: IsoDate, n: number): IsoDate {
  assertInteger("n", n);
  return fromUtcMs(toUtcMs("iso", iso) + n * MS_PER_DAY);
}

/** Whole calendar days from `fromIso` to `toIso` (negative when `toIso` is earlier). */
export function daysBetween(fromIso: IsoDate, toIso: IsoDate): number {
  return Math.round((toUtcMs("toIso", toIso) - toUtcMs("fromIso", fromIso)) / MS_PER_DAY);
}

/** The same day `n` months later, clamped to the end of a shorter month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(iso: IsoDate, n: number): IsoDate {
  assertInteger("n", n);
  const start = new Date(toUtcMs("iso", iso));
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth() + n;
  // Day 0 of the following month is the last day of the target month.
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return fromUtcMs(Date.UTC(year, month, Math.min(start.getUTCDate(), lastDay)));
}
