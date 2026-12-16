import Link from "next/link";
import { Suspense } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { TaskIcon } from "@/components/task-icon";
import { requireUserId } from "@/lib/auth/session";
import { CARE_CATEGORIES } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import { getDb, listCareEventsForOwner, listPlants, listSitterPlants, type Plant } from "@/lib/db";
import { plantStatus, type PlantStatus, type StoredCareEvent } from "@/lib/plants/plant-status";
import { todayIn } from "@/lib/plants/today";
import type { DueTask } from "@/lib/schedule";
import { completeTask } from "./actions";

const TASK_VERB = { water: "Water", fertilize: "Fertilize", repot: "Repot" } as const;

function taskDetail(task: DueTask, status: PlantStatus): string {
  if (task.status === "overdue") return `${task.overdueDays} day${task.overdueDays === 1 ? "" : "s"} overdue`;
  if (task.kind === "water") return `Due now · window closes in ${status.waterIn.toDays} days`;
  if (task.kind === "fertilize") return `Due today · every ${status.profile.fertilizeEveryWeeks} weeks`;
  return `Due today · every ${status.profile.repotEveryMonths / 12} years`;
}

function waterLabel({ waterIn, tasks }: PlantStatus): string {
  if (tasks.some((t) => t.kind === "water")) return "Water now";
  return `${waterIn.fromDays}–${waterIn.toDays} d`;
}

function lightLabel(plant: Plant, status: PlantStatus): string {
  const where = plant.windowDirection ?? "?";
  return `${status.light.dli < 2 ? "Low" : status.light.dli < 6 ? "Medium" : "Bright"} · ${where}`;
}

/** A way into the sitter view for anyone looking after someone else's plants today. */
async function SitterLink() {
  const userId = await requireUserId();
  const shared = await listSitterPlants(await getDb(), userId, todayIn());
  if (shared.length === 0) return null;
  return (
    <Link
      href="/sitter"
      className="mt-4 flex h-12 items-center justify-center rounded-full bg-green-900 font-semibold text-white"
    >
      Plants you&apos;re looking after ({shared.length})
    </Link>
  );
}

async function OwnerHome() {
  const ownerId = await requireUserId();
  const db = await getDb();
  const today = todayIn();
  const [plants, events] = await Promise.all([listPlants(db, ownerId), listCareEventsForOwner(db, ownerId)]);
  const byPlant = new Map<string, StoredCareEvent[]>();
  for (const e of events) byPlant.set(e.plantId, [...(byPlant.get(e.plantId) ?? []), e as StoredCareEvent]);
  const rows = plants.map((plant) => ({
    plant,
    status: plantStatus({ ...plant, addedOn: todayIn(undefined, plant.createdAt) }, byPlant.get(plant.id) ?? [], today),
  }));
  const tasks = rows
    .flatMap(({ plant, status }) => status.tasks.map((task) => ({ plant, status, task })))
    .sort((a, b) => b.task.overdueDays - a.task.overdueDays);

  if (plants.length === 0) {
    return (
      <section className="mt-6 rounded-2xl border border-dashed border-zinc-300 p-6 text-center">
        <p className="font-medium">No plants yet.</p>
        <p className="mt-1 text-sm text-zinc-600">
          Add your first plant to get a watering range and today&apos;s tasks.
        </p>
        <Link
          href="/plants/new"
          className="mt-4 inline-flex h-12 items-center rounded-full bg-green-900 px-6 font-semibold text-white"
        >
          Add a plant
        </Link>
      </section>
    );
  }

  return (
    <>
      <section aria-label="Today's care tasks" className="mt-4 rounded-2xl border border-zinc-200 bg-[#f4f7f4] p-4">
        <p className="text-xs font-semibold tracking-wide text-zinc-600 uppercase">
          Today · {tasks.length === 0 ? "nothing due" : `${tasks.length} care task${tasks.length === 1 ? "" : "s"}`}
        </p>
        <ul className="mt-2 divide-y divide-zinc-200">
          {tasks.map(({ plant, status, task }) => (
            <li key={`${plant.id}-${task.kind}`} className="flex items-center gap-3 py-3">
              <TaskIcon kind={task.kind} />
              <div className="min-w-0 flex-1">
                <p className="truncate">
                  {TASK_VERB[task.kind]} <strong>{plant.nickname}</strong>
                </p>
                <p className={`text-sm ${task.status === "overdue" ? "text-red-700" : "text-zinc-600"}`}>
                  {taskDetail(task, status)}
                </p>
              </div>
              <form action={completeTask}>
                <input type="hidden" name="plantId" value={plant.id} />
                <input type="hidden" name="kind" value={task.kind} />
                <button
                  className="h-11 rounded-full bg-zinc-900 px-5 font-semibold text-white"
                  aria-label={`Done: ${TASK_VERB[task.kind]} ${plant.nickname}`}
                >
                  Done
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <ul className="mt-4 grid grid-cols-2 gap-3">
        {rows.map(({ plant, status }) => (
          <li key={plant.id} className="relative rounded-2xl border border-zinc-200 p-4">
            <Link
              href={`/plants/${plant.id}`}
              className="absolute inset-0 rounded-2xl"
              aria-label={`${plant.nickname}: more info`}
            />
            <CategoryIcon icon={CARE_CATEGORIES[status.profile.categoryId].icon} />
            <p className="mt-3 truncate font-semibold">{plant.nickname}</p>
            <p className="truncate text-sm text-zinc-600">
              {(plant.speciesId && getSpecies(plant.speciesId)?.commonName) ??
                CARE_CATEGORIES[status.profile.categoryId].shortLabel}
            </p>
            <p className="mt-3 flex justify-between text-sm">
              <span className="text-blue-800">{waterLabel(status)}</span>
              <span className="text-zinc-600">{lightLabel(plant, status)}</span>
            </p>
          </li>
        ))}
        <li>
          <Link
            href="/plants/new"
            className="flex h-full min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-400 text-zinc-700"
          >
            <span className="text-3xl leading-none">+</span>
            <span className="mt-1 font-medium">Add a plant</span>
          </Link>
        </li>
      </ul>
      <p className="mt-3 text-xs text-zinc-500">
        Days = water in (predicted range). Light from window direction and distance. Tap a plant for the why.
      </p>
      <Link
        href="/share"
        className="mt-6 flex h-12 items-center justify-center rounded-full border border-zinc-300 font-medium"
      >
        Share plants with a sitter
      </Link>
      <Link href="/accuracy" className="mt-3 flex h-11 items-center justify-center text-green-900 underline">
        How accurate are the predictions?
      </Link>
    </>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Your plants</h1>
        <Link
          href="/plants/new"
          className="flex h-11 items-center rounded-full bg-green-900 px-4 font-semibold text-white"
        >
          + Add plant
        </Link>
      </div>
      <Suspense>
        <SitterLink />
      </Suspense>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <OwnerHome />
      </Suspense>
    </main>
  );
}
