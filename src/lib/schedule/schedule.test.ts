import { describe, expect, it } from "vitest";
import type { CareEvent } from "./care-event";
import { computeSchedule, type ScheduleInput } from "./schedule";

const base: ScheduleInput = {
  today: "2026-12-14",
  arrivedOn: "2026-11-01",
  events: [],
  prediction: { earliestDays: 9, latestDays: 13 },
  fertilizeEveryWeeks: 4,
  repotEveryMonths: 12,
};
const ev = (kind: CareEvent["kind"], on: string): CareEvent => ({ kind, on });

describe("AC1 — next watering window", () => {
  it("starts from the arrival date when the plant was never watered", () => {
    expect(computeSchedule(base).water).toEqual({ lastOn: null, earliestOn: "2026-11-10", latestOn: "2026-11-14" });
  });

  it("starts from the last watering, whatever order the events come in", () => {
    const events = [ev("water", "2026-12-01"), ev("water", "2026-12-05"), ev("water", "2026-11-28")];
    expect(computeSchedule({ ...base, events }).water).toEqual({
      lastOn: "2026-12-05",
      earliestOn: "2026-12-14",
      latestOn: "2026-12-18",
    });
  });

  it("is not moved by fertilizing or repotting", () => {
    const events = [ev("water", "2026-12-05"), ev("fertilize", "2026-12-10"), ev("repot", "2026-12-11")];
    expect(computeSchedule({ ...base, events }).water.earliestOn).toBe("2026-12-14");
  });
});
