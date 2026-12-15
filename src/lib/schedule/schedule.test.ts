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

describe("AC4 — logging 'soil still wet' pushes the next watering later", () => {
  const watered = ev("water", "2026-12-01"); // window 2026-12-10 … 2026-12-14
  const water = (...extra: CareEvent[]) => computeSchedule({ ...base, events: [watered, ...extra] }).water;

  it("soil wet inside the window moves earliest to the next day", () => {
    expect(water(ev("soil_wet", "2026-12-12"))).toEqual({
      lastOn: "2026-12-01",
      earliestOn: "2026-12-13",
      latestOn: "2026-12-14",
    });
  });

  it("counts on the day the window opens", () => {
    expect(water(ev("soil_wet", "2026-12-10")).earliestOn).toBe("2026-12-11");
  });

  it("soil wet on the last day pushes latest along with earliest", () => {
    expect(water(ev("soil_wet", "2026-12-14"))).toMatchObject({ earliestOn: "2026-12-15", latestOn: "2026-12-15" });
  });

  it("uses the latest soil-wet check when there are several", () => {
    expect(water(ev("soil_wet", "2026-12-13"), ev("soil_wet", "2026-12-11")).earliestOn).toBe("2026-12-14");
  });

  it("ignores soil wet before the window opened", () => {
    expect(water(ev("soil_wet", "2026-12-05"))).toMatchObject({ earliestOn: "2026-12-10", latestOn: "2026-12-14" });
  });

  it("a newer watering resets the window (an older soil-wet check no longer applies)", () => {
    const s = computeSchedule({
      ...base,
      events: [ev("water", "2026-11-01"), ev("soil_wet", "2026-11-12"), ev("water", "2026-11-13")],
    });
    expect(s.water).toMatchObject({ earliestOn: "2026-11-22", latestOn: "2026-11-26" });
  });
});

describe("events outside [arrivedOn, today] are ignored, not thrown", () => {
  it("ignores events dated after today", () => {
    const events = [ev("water", "2026-12-01"), ev("water", "2026-12-20"), ev("soil_wet", "2026-12-21")];
    expect(computeSchedule({ ...base, events }).water).toEqual({
      lastOn: "2026-12-01",
      earliestOn: "2026-12-10",
      latestOn: "2026-12-14",
    });
  });

  it("ignores events dated before the plant arrived", () => {
    const events = [ev("fertilize", "2026-10-15"), ev("repot", "2026-10-31"), ev("water", "2026-10-30")];
    const s = computeSchedule({ ...base, events });
    expect(s.water.lastOn).toBeNull();
    expect(s.fertilize).toEqual({ lastOn: null, dueOn: "2026-11-29" });
    expect(s.repot.lastOn).toBeNull();
  });

  it("keeps events dated exactly on the arrival date or today", () => {
    const events = [ev("repot", "2026-11-01"), ev("water", "2026-12-14")];
    const s = computeSchedule({ ...base, events });
    expect(s.repot.lastOn).toBe("2026-11-01");
    expect(s.water.lastOn).toBe("2026-12-14");
  });
});

describe("input validation — RangeError naming the parameter", () => {
  it.each<[string, Partial<ScheduleInput>, RegExp]>([
    ["malformed today", { today: "2026/12/14" }, /today/],
    ["malformed arrivedOn", { arrivedOn: "2026-11-31" }, /arrivedOn/],
    ["arrival after today", { arrivedOn: "2026-12-15" }, /arrivedOn/],
    ["malformed event date", { events: [ev("water", "2026-12-1")] }, /events\[0\]\.on/],
    ["unknown event kind", { events: [{ kind: "prune" as CareEvent["kind"], on: "2026-12-01" }] }, /events\[0\]\.kind/],
    ["zero fertilize interval", { fertilizeEveryWeeks: 0 }, /fertilizeEveryWeeks/],
    ["fractional fertilize interval", { fertilizeEveryWeeks: 1.5 }, /fertilizeEveryWeeks/],
    ["negative repot interval", { repotEveryMonths: -1 }, /repotEveryMonths/],
    ["earliest below 1 day", { prediction: { earliestDays: 0, latestDays: 3 } }, /earliestDays/],
    ["latest before earliest", { prediction: { earliestDays: 5, latestDays: 4 } }, /latestDays/],
    ["fractional days", { prediction: { earliestDays: 2.5, latestDays: 4 } }, /earliestDays/],
  ])("rejects %s", (_label, patch, message) => {
    expect(() => computeSchedule({ ...base, ...patch })).toThrow(RangeError);
    expect(() => computeSchedule({ ...base, ...patch })).toThrow(message);
  });
});
