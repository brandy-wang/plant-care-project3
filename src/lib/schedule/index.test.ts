import { describe, expect, it } from "vitest";
import * as schedule from "./index";

describe("public API of src/lib/schedule", () => {
  it("exports the functions and constants other tickets depend on", () => {
    expect(schedule.CARE_EVENT_KINDS).toEqual(["water", "soil_wet", "fertilize", "repot"]);
    for (const fn of [
      "addDays",
      "addMonths",
      "daysBetween",
      "calibrationFactor",
      "adjustPrediction",
      "computeSchedule",
      "dueTasks",
    ] as const) {
      expect(typeof schedule[fn]).toBe("function");
    }
  });

  it("end to end: early watering tightens the range, and today's tasks follow from the log", () => {
    const predicted = { earliestDays: 9, latestDays: 13 };
    const factor = schedule.calibrationFactor([
      { kind: "water", daysSinceLastWatering: 7, predicted },
      { kind: "water", daysSinceLastWatering: 8, predicted },
    ]);
    const prediction = schedule.adjustPrediction(predicted, factor); // ≈0.680 → 6–9 days
    const today = "2026-12-14";
    const s = schedule.computeSchedule({
      today,
      arrivedOn: "2026-11-01",
      events: [
        { kind: "water", on: "2026-11-23" },
        { kind: "water", on: "2026-12-01" },
        { kind: "fertilize", on: "2026-11-10" },
      ],
      prediction,
      fertilizeEveryWeeks: 4,
      repotEveryMonths: 12,
    });
    expect(prediction).toEqual({ earliestDays: 6, latestDays: 9 });
    expect(schedule.dueTasks(s, today)).toEqual([
      { kind: "fertilize", dueOn: "2026-12-08", overdueDays: 6, status: "overdue" },
      { kind: "water", dueOn: "2026-12-07", overdueDays: 4, status: "overdue" },
    ]);
  });
});
