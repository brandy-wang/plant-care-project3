export type AccuracyEvent = {
  kind: "water" | "soil_wet" | "fertilize" | "repot";
  /** ISO calendar date, "YYYY-MM-DD". */
  on: string;
  predictedEarliestDays: number | null;
  predictedLatestDays: number | null;
};

export type WateringInterval = {
  fromOn: string;
  toOn: string;
  actualDays: number;
  predicted: { earliestDays: number; latestDays: number } | null;
};

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01 for an ISO calendar date; UTC so DST never shifts a day. */
function dayNumber(on: string): number {
  const match = ISO_DAY.exec(on);
  const ms = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
  if (!match || new Date(ms).toISOString().slice(0, 10) !== on) {
    throw new RangeError(`on must be an ISO date "YYYY-MM-DD", got ${on}`);
  }
  return ms / MS_PER_DAY;
}

/**
 * One interval per watering after the first, in date order. `predicted` is the range stored on the
 * previous watering: what the app predicted for this interval. Non-water events are ignored.
 */
export function wateringIntervals(events: readonly AccuracyEvent[]): WateringInterval[] {
  const waterings = events
    .filter((e) => e.kind === "water")
    .map((e) => ({ event: e, day: dayNumber(e.on) }))
    .sort((a, b) => a.day - b.day);

  return waterings.slice(1).map(({ event, day }, i) => {
    const prev = waterings[i];
    const { predictedEarliestDays: earliestDays, predictedLatestDays: latestDays } = prev.event;
    return {
      fromOn: prev.event.on,
      toOn: event.on,
      actualDays: day - prev.day,
      predicted: earliestDays === null || latestDays === null ? null : { earliestDays, latestDays },
    };
  });
}
