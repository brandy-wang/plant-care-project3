export type CareEventKind = "watered" | "still-wet";

export type CareEvent = {
  /** Whole days since the plant was added. */
  day: number;
  kind: CareEventKind;
};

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

export function lossCorrection(centralDays: number, intervals: readonly number[]): number {
  if (intervals.length === 0) return 1;
  const recent = intervals.slice(-3);
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.min(2, Math.max(0.5, centralDays / mean));
}
