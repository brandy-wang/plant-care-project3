import { describe, expect, it } from "vitest";
import type { DueTask } from "@/lib/schedule";
import { sitterDay, type SitterPlantDay } from "./sitter-tasks";

const TODAY = "2026-12-16";
const due = (kind: DueTask["kind"], overdueDays = 0): DueTask => ({
  kind,
  dueOn: TODAY,
  overdueDays,
  status: overdueDays > 0 ? "overdue" : "due",
});
const plant = (id: string, over: Partial<SitterPlantDay> = {}): SitterPlantDay => ({
  id,
  endsOn: "2026-12-20",
  tasks: [],
  waterFromDays: 3,
  soilWetToday: false,
  ...over,
});

describe("sitterDay — the sitter's task list (#57 review)", () => {
  it("keeps water and fertilize tasks, drops repot (the owner's job)", () => {
    const day = sitterDay([plant("a", { tasks: [due("water"), due("fertilize"), due("repot")] })], TODAY);
    expect(day.tasks.map((t) => t.task.kind)).toEqual(["water", "fertilize"]);
  });

  it("'soil still wet' logged today hides that plant's watering, not its fertilizing", () => {
    const day = sitterDay(
      [
        plant("a", { tasks: [due("water"), due("fertilize")], soilWetToday: true }),
        plant("b", { tasks: [due("water")] }),
      ],
      TODAY,
    );
    expect(day.tasks.map((t) => `${t.id}:${t.task.kind}`)).toEqual(["a:fertilize", "b:water"]);
  });

  it("lists overdue tasks first", () => {
    const day = sitterDay([plant("a", { tasks: [due("water")] }), plant("b", { tasks: [due("water", 2)] })], TODAY);
    expect(day.tasks.map((t) => t.id)).toEqual(["b", "a"]);
  });

  it("next: the soonest watering among plants with none due today", () => {
    const day = sitterDay(
      [
        plant("a", { waterFromDays: 4 }),
        plant("b", { waterFromDays: 2 }),
        plant("c", { tasks: [due("water")], waterFromDays: 0 }),
      ],
      TODAY,
    );
    expect(day.next).toEqual({ id: "b", inDays: 2 });
  });

  it("next: never a day after that plant's share ends (the end date itself counts)", () => {
    expect(sitterDay([plant("a", { endsOn: "2026-12-17", waterFromDays: 2 })], TODAY).next).toBeNull();
    expect(sitterDay([plant("a", { endsOn: "2026-12-18", waterFromDays: 2 })], TODAY).next).toEqual({
      id: "a",
      inDays: 2,
    });
    const day = sitterDay(
      [plant("a", { endsOn: "2026-12-17", waterFromDays: 1 }), plant("b", { endsOn: "2026-12-17", waterFromDays: 3 })],
      TODAY,
    );
    expect(day.next).toEqual({ id: "a", inDays: 1 });
  });

  it("a plant whose watering was settled by 'soil still wet' today isn't offered as next", () => {
    expect(sitterDay([plant("a", { soilWetToday: true, waterFromDays: 0 })], TODAY).next).toBeNull();
  });
});
