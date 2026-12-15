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

describe("AC2 — fertilize and repot due dates", () => {
  it("count from the arrival date when never done", () => {
    const s = computeSchedule(base);
    expect(s.fertilize).toEqual({ lastOn: null, dueOn: "2026-11-29" });
    expect(s.repot).toEqual({ lastOn: null, dueOn: "2027-11-01" });
  });

  it("count from the last event of that kind (fertilize every N weeks, repot every N months)", () => {
    const events = [
      ev("fertilize", "2026-11-20"),
      ev("repot", "2026-11-15"),
      ev("fertilize", "2026-12-04"),
      ev("water", "2026-12-12"),
    ];
    const s = computeSchedule({ ...base, events, fertilizeEveryWeeks: 2, repotEveryMonths: 18 });
    expect(s.fertilize).toEqual({ lastOn: "2026-12-04", dueOn: "2026-12-18" });
    expect(s.repot).toEqual({ lastOn: "2026-11-15", dueOn: "2028-05-15" });
  });

  it("repot due date clamps to the month end", () => {
    const s = computeSchedule({ ...base, arrivedOn: "2026-08-31", repotEveryMonths: 6 });
    expect(s.repot.dueOn).toBe("2027-02-28");
  });
});
