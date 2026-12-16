import { dliFromLux } from "./light";
import { assertInRange } from "./validate";

// FAO-56 (Allen et al. 1998) ch. 3, as cited in docs/research/window-dli.md#recommendation.
const SOLAR_DECLINATION_AMPLITUDE_RAD = 0.409; // eq. 24
const SOLAR_DECLINATION_PHASE_RAD = 1.39; // eq. 24
const DAYS_PER_YEAR = 365; // eq. 24 uses 365 for every year
const HOURS_PER_DAY = 24;
const MS_PER_DAY = 86_400_000;

// Beyond the polar circles day length hits 0 or 24 h for weeks; the indoor model is not meant for that.
export const MAX_ABS_LATITUDE_DEG = 66;

export const WINDOW_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type WindowDirection = (typeof WINDOW_DIRECTIONS)[number];

export const WINDOW_DISTANCES = ["sill", "near", "mid", "far"] as const;
export type WindowDistance = (typeof WINDOW_DISTANCES)[number];

export const WINDOW_DISTANCE_LABELS: Readonly<Record<WindowDistance, string>> = {
  sill: "On the sill",
  near: "About 1 m",
  mid: "2–3 m",
  far: "Further away",
};

/** Bay Area (≈ Palo Alto) latitude, used until the owner sets a location. */
export const DEFAULT_LATITUDE_DEG = 37.4;

// 1 foot-candle = 1 lm/ft² = 10.764 lux (unit definition; docs/research/window-dli.md#recommendation).
export const LUX_PER_FOOT_CANDLE = 10.764;

type FootCandleRow = Readonly<Record<WindowDistance, number>>;

// Typical daytime foot-candles, northern hemisphere: University of Illinois Extension tiers, halving per band,
// diagonals the geometric mean of their neighbours, rounded as printed in docs/research/window-dli.md.
const SOUTH_FC: FootCandleRow = { sill: 1500, near: 300, mid: 150, far: 75 };
const SOUTH_DIAGONAL_FC: FootCandleRow = { sill: 670, near: 210, mid: 105, far: 55 };
const EAST_WEST_FC: FootCandleRow = { sill: 300, near: 150, mid: 75, far: 40 };
const NORTH_DIAGONAL_FC: FootCandleRow = { sill: 210, near: 105, mid: 55, far: 25 };
const NORTH_FC: FootCandleRow = { sill: 150, near: 75, mid: 40, far: 20 };

export const FOOT_CANDLES: Readonly<Record<WindowDirection, FootCandleRow>> = {
  N: NORTH_FC,
  NE: NORTH_DIAGONAL_FC,
  E: EAST_WEST_FC,
  SE: SOUTH_DIAGONAL_FC,
  S: SOUTH_FC,
  SW: SOUTH_DIAGONAL_FC,
  W: EAST_WEST_FC,
  NW: NORTH_DIAGONAL_FC,
};

// South of the equator the sun is to the north, so the table is mirrored (docs/research/window-dli.md#recommendation).
const SOUTHERN_HEMISPHERE_EQUIVALENT: Readonly<Record<WindowDirection, WindowDirection>> = {
  N: "S",
  NE: "SE",
  E: "E",
  SE: "NE",
  S: "N",
  SW: "NW",
  W: "W",
  NW: "SW",
};

// Same plausibility bound as dliFromLux: full summer sun is ~100–120k lux.
const MAX_LUX_READING = 200_000;

// The estimate is shown as ÷2 to ×2 (docs/research/window-dli.md#presenting-uncertainty-to-users).
const DLI_UNCERTAINTY_FACTOR = 2;

export type WindowLightInput = {
  direction: WindowDirection;
  distance: WindowDistance;
  /** Degrees, south negative. */
  latitudeDeg: number;
  /** Calendar date `YYYY-MM-DD`; sets the day length. */
  isoDate: string;
  /** Average daytime lux from a phone meter at leaf height; replaces the table when given. */
  luxReading?: number;
};

export type DliEstimate = {
  /** Point estimate, mol·m⁻²·d⁻¹, for the watering model. */
  dli: number;
  low: number;
  high: number;
  source: "window" | "lux";
  /** Day length used, h. */
  hours: number;
};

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

/** Typical daytime lux from the foot-candle table, mirrored south of the equator. */
function windowLux(direction: WindowDirection, distance: WindowDistance, latitudeDeg: number): number {
  const tableDirection = latitudeDeg < 0 ? SOUTHERN_HEMISPHERE_EQUIVALENT[direction] : direction;
  return FOOT_CANDLES[tableDirection][distance] * LUX_PER_FOOT_CANDLE;
}

/** Estimated daily light integral at a plant near a window, with a ½×–2× range for display. */
export function estimateDli(input: WindowLightInput): DliEstimate {
  const { direction, distance, latitudeDeg, isoDate, luxReading } = input;
  if (!WINDOW_DIRECTIONS.includes(direction)) {
    throw new RangeError(`direction must be one of ${WINDOW_DIRECTIONS.join(", ")}, got ${direction}`);
  }
  if (!WINDOW_DISTANCES.includes(distance)) {
    throw new RangeError(`distance must be one of ${WINDOW_DISTANCES.join(", ")}, got ${distance}`);
  }
  if (luxReading !== undefined) assertInRange("luxReading", luxReading, 0, MAX_LUX_READING);

  const hours = dayLengthHours(latitudeDeg, dayOfYear(isoDate));
  const lux = luxReading ?? windowLux(direction, distance, latitudeDeg);
  const dli = dliFromLux(lux, hours);
  return {
    dli,
    low: dli / DLI_UNCERTAINTY_FACTOR,
    high: dli * DLI_UNCERTAINTY_FACTOR,
    source: luxReading === undefined ? "window" : "lux",
    hours,
  };
}
