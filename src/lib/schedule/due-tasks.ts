import type { TaskKind } from "./care-event";
import { daysBetween, type IsoDate } from "./dates";
import type { CareSchedule } from "./schedule";

export type DueTask = {
  kind: TaskKind;
  dueOn: IsoDate;
  /** Whole days past the deadline (water: past latestOn); 0 while still due. */
  overdueDays: number;
  status: "due" | "overdue";
};

/** Tasks due today or overdue, most overdue first, then water, fertilize, repot. */
export function dueTasks(schedule: CareSchedule, today: IsoDate): DueTask[] {
  const { water, fertilize, repot } = schedule;
  const candidates: Array<{ kind: TaskKind; dueOn: IsoDate; deadline: IsoDate }> = [
    { kind: "water", dueOn: water.earliestOn, deadline: water.latestOn },
    { kind: "fertilize", dueOn: fertilize.dueOn, deadline: fertilize.dueOn },
    { kind: "repot", dueOn: repot.dueOn, deadline: repot.dueOn },
  ];
  return candidates
    .filter((c) => daysBetween(c.dueOn, today) >= 0)
    .map(({ kind, dueOn, deadline }) => {
      const overdueDays = Math.max(0, daysBetween(deadline, today));
      return { kind, dueOn, overdueDays, status: overdueDays > 0 ? ("overdue" as const) : ("due" as const) };
    })
    .sort((a, b) => b.overdueDays - a.overdueDays || TASK_ORDER.indexOf(a.kind) - TASK_ORDER.indexOf(b.kind));
}

const TASK_ORDER: readonly TaskKind[] = ["water", "fertilize", "repot"];
