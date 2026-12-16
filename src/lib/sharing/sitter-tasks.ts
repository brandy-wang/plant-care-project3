import { daysBetween, type DueTask } from "@/lib/schedule";

/** One shared plant as the sitter page sees it today. */
export type SitterPlantDay = {
  id: string;
  endsOn: string;
  tasks: DueTask[];
  /** Days from today until the watering window opens (from `plantStatus().waterIn.fromDays`). */
  waterFromDays: number;
  soilWetToday: boolean;
};

export type SitterDay = {
  tasks: { id: string; task: DueTask }[];
  next: { id: string; inDays: number } | null;
};

/**
 * What the sitter sees today: water and fertilize tasks (repotting is the owner's job), most overdue first.
 * "Soil still wet" logged today settles that plant's watering. `next` is the soonest upcoming watering that
 * still falls within that plant's share, so the page never promises a task the sitter won't be there for.
 */
export function sitterDay(plants: SitterPlantDay[], today: string): SitterDay {
  const tasks = plants
    .flatMap((p) =>
      p.tasks
        .filter((t) => t.kind === "fertilize" || (t.kind === "water" && !p.soilWetToday))
        .map((task) => ({ id: p.id, task })),
    )
    .sort((a, b) => b.task.overdueDays - a.task.overdueDays);
  const next = plants
    .filter((p) => !p.soilWetToday && !p.tasks.some((t) => t.kind === "water"))
    .filter((p) => p.waterFromDays >= 1 && p.waterFromDays <= daysBetween(today, p.endsOn))
    .sort((a, b) => a.waterFromDays - b.waterFromDays)[0];
  return { tasks, next: next ? { id: next.id, inDays: next.waterFromDays } : null };
}
