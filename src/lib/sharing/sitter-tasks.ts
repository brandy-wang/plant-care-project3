import type { DueTask } from "@/lib/schedule";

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

export function sitterDay(_plants: SitterPlantDay[], _today: string): SitterDay {
  throw new Error("not implemented");
}
