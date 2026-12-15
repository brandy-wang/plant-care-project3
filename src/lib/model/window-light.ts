import { assertInRange } from "./validate";

// FAO-56 (Allen et al. 1998) ch. 3, as cited in docs/research/window-dli.md#recommendation.
const SOLAR_DECLINATION_AMPLITUDE_RAD = 0.409; // eq. 24
const SOLAR_DECLINATION_PHASE_RAD = 1.39; // eq. 24
const DAYS_PER_YEAR = 365; // eq. 24 uses 365 for every year
const HOURS_PER_DAY = 24;
const MS_PER_DAY = 86_400_000;

// Beyond the polar circles day length hits 0 or 24 h for weeks; the indoor model is not meant for that.
export const MAX_ABS_LATITUDE_DEG = 66;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day of the year (1 = 1 January) for a `YYYY-MM-DD` calendar date, independent of the local time zone. */
export function dayOfYear(isoDate: string): number {
  const match = ISO_DATE.exec(isoDate);
  const [year, month, day] = match ? match.slice(1).map(Number) : [Number.NaN, Number.NaN, Number.NaN];
  const utcMs = Date.UTC(year, month - 1, day);
  const parsed = new Date(utcMs);
  if (!match || parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new RangeError(`isoDate must be a YYYY-MM-DD calendar date, got ${isoDate}`);
  }
  return (utcMs - Date.UTC(year, 0, 1)) / MS_PER_DAY + 1;
}

/** Hours from sunrise to sunset at `latitudeDeg` (south negative) on day `dayOfYear` (FAO-56 eqs 24, 25, 34). */
export function dayLengthHours(latitudeDeg: number, dayOfYear: number): number {
  assertInRange("latitudeDeg", latitudeDeg, -MAX_ABS_LATITUDE_DEG, MAX_ABS_LATITUDE_DEG);
  assertInRange("dayOfYear", dayOfYear, 1, 366);
  const latitudeRad = (latitudeDeg * Math.PI) / 180;
  const declinationRad =
    SOLAR_DECLINATION_AMPLITUDE_RAD * Math.sin((2 * Math.PI * dayOfYear) / DAYS_PER_YEAR - SOLAR_DECLINATION_PHASE_RAD);
  const cosSunsetHourAngle = Math.min(1, Math.max(-1, -Math.tan(latitudeRad) * Math.tan(declinationRad)));
  return (HOURS_PER_DAY / Math.PI) * Math.acos(cosSunsetHourAngle);
}
