import Link from "next/link";
import { Suspense } from "react";
import { shortDate } from "@/components/short-date";
import { TaskIcon } from "@/components/task-icon";
import { requireUserId } from "@/lib/auth/session";
import { CARE_CATEGORIES } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import { getDb, listSitterPlants, type Plant } from "@/lib/db";
import { plantStatus, type StoredCareEvent } from "@/lib/plants/plant-status";
import { todayIn } from "@/lib/plants/today";
import { logSitterTask } from "./actions";

const DIRECTION = {
  N: "north",
  NE: "north-east",
  E: "east",
  SE: "south-east",
  S: "south",
  SW: "south-west",
  W: "west",
  NW: "north-west",
};

function kindOf(plant: Plant): string {
  return (
    (plant.speciesId && getSpecies(plant.speciesId)?.commonName) ||
    CARE_CATEGORIES[plant.categoryId as keyof typeof CARE_CATEGORIES]?.shortLabel ||
    "Plant"
  );
}

function where(plant: Plant): string {
  const dir = plant.windowDirection && DIRECTION[plant.windowDirection as keyof typeof DIRECTION];
  return dir ? `${kindOf(plant)} · ${dir} window` : kindOf(plant);
}

function TaskButton({
  plantId,
  kind,
  label,
  primary,
}: {
  plantId: string;
  kind: string;
  label: string;
  primary?: boolean;
}) {
  return (
    <form action={logSitterTask} className="flex-1">
      <input type="hidden" name="plantId" value={plantId} />
      <input type="hidden" name="kind" value={kind} />
      <button
        className={`h-12 w-full rounded-full font-semibold ${primary ? "bg-green-900 text-white" : "border border-zinc-300"}`}
      >
        {label}
      </button>
    </form>
  );
}

async function SitterToday() {
  const sitterId = await requireUserId();
  const today = todayIn();
  const shared = await listSitterPlants(await getDb(), sitterId, today);

  if (shared.length === 0) {
    return (
      <>
        <h1 className="mt-2 text-2xl font-bold">Today</h1>
        <p className="mt-4 text-zinc-600">No plants are shared with you right now.</p>
      </>
    );
  }

  const rows = shared.map(({ plant, events, endsOn }) => {
    const status = plantStatus(
      { ...plant, addedOn: todayIn(undefined, plant.createdAt) },
      events as StoredCareEvent[],
      today,
    );
    const checkedWetToday = events.some((e) => e.kind === "soil_wet" && e.on === today);
    // Sitters water and fertilize; repotting is the owner's job. "Soil still wet" today settles the watering.
    const tasks = status.tasks.filter((t) => t.kind === "fertilize" || (t.kind === "water" && !checkedWetToday));
    return { plant, endsOn, status, tasks };
  });
  const until = rows.reduce((max, r) => (r.endsOn > max ? r.endsOn : max), rows[0].endsOn);
  const tasks = rows.flatMap((r) => r.tasks.map((task) => ({ ...r, task })));
  const next = rows
    .filter((r) => !r.tasks.some((t) => t.kind === "water"))
    .sort((a, b) => a.status.waterIn.fromDays - b.status.waterIn.fromDays)[0];

  return (
    <>
      <p className="text-sm text-zinc-600">
        Looking after {rows.length} plant{rows.length === 1 ? "" : "s"} until {shortDate(until)}
      </p>
      <h1 className="text-2xl font-bold">Today</h1>
      <ul className="mt-4 space-y-4">
        {tasks.map(({ plant, task }) => (
          <li key={`${plant.id}-${task.kind}`} className="rounded-2xl border border-zinc-200 p-4">
            <div className="flex gap-3">
              <TaskIcon kind={task.kind} />
              <div className="min-w-0">
                <p className="font-semibold">
                  {task.kind === "water" ? "Water" : "Fertilize"} {plant.nickname}
                  {task.status === "overdue" && <span className="font-normal text-red-700"> · overdue</span>}
                </p>
                <p className="truncate text-sm text-zinc-600">{where(plant)}</p>
              </div>
            </div>
            {task.kind === "water" && (
              <p className="mt-3 text-sm text-zinc-700">
                Check the top few cm of soil first. If it&apos;s dry, water until it drains from the bottom.
              </p>
            )}
            <div className="mt-3 flex gap-3">
              <TaskButton plantId={plant.id} kind={task.kind} label="Done" primary />
              {task.kind === "water" && <TaskButton plantId={plant.id} kind="soil_wet" label="Soil still wet" />}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-2xl bg-[#f4f7f4] p-4 text-sm">
        {tasks.length === 0 ? "Nothing to do today." : "Nothing else today."}
        {next &&
          ` Next: water ${next.plant.nickname} ${
            next.status.waterIn.fromDays <= 1 ? "tomorrow" : `in ${next.status.waterIn.fromDays} days`
          }.`}
      </p>
      <p className="mt-10 text-center text-sm text-zinc-500">What you log helps the app learn each plant.</p>
    </>
  );
}

export default function SitterPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-4 pb-12">
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <SitterToday />
      </Suspense>
      <Link href="/home" className="mt-6 flex h-11 items-center justify-center text-green-900 underline">
        My own plants
      </Link>
    </main>
  );
}
