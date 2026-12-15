import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { addDays } from "./dates";
import { dueTasks } from "./due-tasks";
import type { CareSchedule } from "./schedule";

const schedule: CareSchedule = {
  water: { lastOn: "2026-12-01", earliestOn: "2026-12-10", latestOn: "2026-12-14" },
  fertilize: { lastOn: "2026-11-20", dueOn: "2026-12-18" },
  repot: { lastOn: null, dueOn: "2027-11-01" },
};

describe("AC3 — tasks due today or overdue", () => {
  it("lists nothing before any window opens", () => {
    expect(dueTasks(schedule, "2026-12-09")).toEqual([]);
  });

  it("lists water as due from the first day of its window", () => {
    expect(dueTasks(schedule, "2026-12-10")).toEqual([
      { kind: "water", dueOn: "2026-12-10", overdueDays: 0, status: "due" },
    ]);
  });

  it("water is still only due on the last day of its window", () => {
    expect(dueTasks(schedule, "2026-12-14")).toEqual([
      { kind: "water", dueOn: "2026-12-10", overdueDays: 0, status: "due" },
    ]);
  });

  it("water is overdue by the days past the end of its window", () => {
    expect(dueTasks(schedule, "2026-12-16")).toEqual([
      { kind: "water", dueOn: "2026-12-10", overdueDays: 2, status: "overdue" },
    ]);
  });

  it("fertilize is due on its due date and overdue after it", () => {
    expect(dueTasks(schedule, "2026-12-18")[1]).toEqual({
      kind: "fertilize",
      dueOn: "2026-12-18",
      overdueDays: 0,
      status: "due",
    });
    expect(dueTasks(schedule, "2026-12-21")[1]).toEqual({
      kind: "fertilize",
      dueOn: "2026-12-18",
      overdueDays: 3,
      status: "overdue",
    });
  });

  it("repot is listed once its due date arrives", () => {
    expect(dueTasks(schedule, "2027-11-01").map((t) => t.kind)).toContain("repot");
  });

  it("sorts most overdue first", () => {
    const s: CareSchedule = {
      water: { lastOn: null, earliestOn: "2026-12-10", latestOn: "2026-12-14" }, // 2 overdue
      fertilize: { lastOn: null, dueOn: "2026-12-01" }, // 15 overdue
      repot: { lastOn: null, dueOn: "2026-12-10" }, // 6 overdue
    };
    expect(dueTasks(s, "2026-12-16").map((t) => [t.kind, t.overdueDays])).toEqual([
      ["fertilize", 15],
      ["repot", 6],
      ["water", 2],
    ]);
  });

  it("breaks ties as water, fertilize, repot", () => {
    const s: CareSchedule = {
      water: { lastOn: null, earliestOn: "2026-12-14", latestOn: "2026-12-16" },
      fertilize: { lastOn: null, dueOn: "2026-12-12" },
      repot: { lastOn: null, dueOn: "2026-12-12" },
    };
    expect(dueTasks(s, "2026-12-12").map((t) => t.kind)).toEqual(["fertilize", "repot"]);
    expect(dueTasks(s, "2026-12-14").map((t) => t.kind)).toEqual(["fertilize", "repot", "water"]);
    const allFourOverdue = { ...s, water: { lastOn: null, earliestOn: "2026-12-10", latestOn: "2026-12-12" } };
    expect(dueTasks(allFourOverdue, "2026-12-16").map((t) => t.kind)).toEqual(["water", "fertilize", "repot"]);
  });

  it("property: sorted by overdueDays, status matches, nothing listed before it is due", () => {
    const day = fc.integer({ min: -40, max: 40 });
    fc.assert(
      fc.property(day, fc.nat(20), day, day, day, (opens, span, fert, repot, t) => {
        const at = (n: number) => addDays("2026-12-14", n);
        const s: CareSchedule = {
          water: { lastOn: null, earliestOn: at(opens), latestOn: at(opens + span) },
          fertilize: { lastOn: null, dueOn: at(fert) },
          repot: { lastOn: null, dueOn: at(repot) },
        };
        const tasks = dueTasks(s, at(t));
        tasks.forEach((task, i) => {
          expect(task.dueOn <= at(t)).toBe(true);
          expect(task.status === "overdue").toBe(task.overdueDays > 0);
          expect(task.overdueDays).toBeGreaterThanOrEqual(0);
          if (i > 0) expect(task.overdueDays).toBeLessThanOrEqual(tasks[i - 1].overdueDays);
        });
        expect(tasks.some((x) => x.kind === "water")).toBe(t >= opens);
        expect(tasks.some((x) => x.kind === "fertilize")).toBe(t >= fert);
        expect(tasks.some((x) => x.kind === "repot")).toBe(t >= repot);
      }),
    );
  });
});
