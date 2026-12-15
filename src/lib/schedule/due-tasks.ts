import type { TaskKind } from "./care-event";
import type { IsoDate } from "./dates";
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
  throw new Error(`not implemented: dueTasks(${schedule.water.earliestOn}, ${today})`);
}
