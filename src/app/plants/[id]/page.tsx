import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { WhyCard } from "@/components/why-card";
import { requireUserId } from "@/lib/auth/session";
import { CARE_CATEGORIES } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import { explainWatering } from "@/lib/explain/explain-watering";
import { getDb, getPlant, listCareEvents } from "@/lib/db";
import { WINDOW_DISTANCE_LABELS, type WindowDistance } from "@/lib/model/window-light";
import { plantStatus, type StoredCareEvent } from "@/lib/plants/plant-status";
import { todayIn } from "@/lib/plants/today";
import { daysBetween } from "@/lib/schedule";
import { removePlant } from "./actions";
import { LogCareForm } from "./log-care-form";

const DIRECTION_NAMES: Record<string, string> = {
  N: "North",
  NE: "North-east",
  E: "East",
  SE: "South-east",
  S: "South",
  SW: "South-west",
  W: "West",
  NW: "North-west",
};
const EVENT_LABEL = { water: "Watered", soil_wet: "Soil still wet", fertilize: "Fertilized", repot: "Repotted" };

function ago(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

function inDays(days: number): string {
  if (days <= 0) return "due now";
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  if (days < 365) return `in ${Math.round(days / 30)} months`;
  const years = Math.round(days / 365);
  return years === 1 ? "in a year" : `in ${years} years`;
}

async function PlantDetails({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await requireUserId();
  const { id } = await params;
  const db = await getDb();
  const plant = await getPlant(db, ownerId, id);
  if (!plant) notFound();
  const events = (await listCareEvents(db, ownerId, plant.id, 200)) ?? [];
  const today = todayIn();
  const status = plantStatus(
    { ...plant, addedOn: todayIn(undefined, plant.createdAt) },
    events as StoredCareEvent[],
    today,
  );
  const category = CARE_CATEGORIES[status.profile.categoryId];
  const species = plant.speciesId ? getSpecies(plant.speciesId) : undefined;
  const explanation = explainWatering(
    { potDiameterCm: plant.potDiameterCm, soil: plant.soil as never, preference: status.profile.preference },
    status.modelPrediction,
  );
  const { water, fertilize, repot } = status.schedule;
  const lightBand = status.light.dli < 2 ? "Low" : status.light.dli < 6 ? "Medium" : "Bright";

  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <div className="grid size-16 place-items-center rounded-2xl bg-green-50">
          <CategoryIcon icon={category.icon} size={36} />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{plant.nickname}</h1>
          <p className="text-zinc-600">
            {species?.commonName ?? "Other"} · {category.label}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">Arrived</dt>
          <dd className="font-semibold">{ago(daysBetween(plant.arrivedOn, today))}</dd>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">Last watered</dt>
          <dd className="font-semibold">{water.lastOn ? ago(daysBetween(water.lastOn, today)) : "not logged yet"}</dd>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">Window</dt>
          <dd className="font-semibold">
            {plant.windowDirection ? DIRECTION_NAMES[plant.windowDirection] : "Unknown"},{" "}
            {plant.windowDistance ? WINDOW_DISTANCE_LABELS[plant.windowDistance as WindowDistance].toLowerCase() : ""}
          </dd>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">
            Light {status.light.source === "lux" ? "(phone reading)" : "(estimate)"}
          </dt>
          <dd className="font-semibold">{lightBand}</dd>
          <dd className="text-xs text-zinc-600">
            DLI {status.light.dli.toFixed(1)}, could be {status.light.low.toFixed(1)}–{status.light.high.toFixed(1)}
          </dd>
        </div>
      </dl>

      <section className="mt-5 rounded-2xl border border-zinc-200 p-4">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-600 uppercase">Next care</h2>
        <dl className="mt-2 divide-y divide-zinc-200">
          <div className="flex justify-between py-2">
            <dt>Water</dt>
            <dd className="font-semibold">
              {status.waterIn.fromDays <= 0 ? "now" : `in ${status.waterIn.fromDays}–${status.waterIn.toDays} days`}
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt>Fertilize</dt>
            <dd>
              <span className="font-semibold">{inDays(daysBetween(today, fertilize.dueOn))}</span>
              <span className="text-zinc-600"> · every {status.profile.fertilizeEveryWeeks} wk</span>
            </dd>
          </div>
          <div className="flex justify-between py-2">
            <dt>Repot</dt>
            <dd>
              <span className="font-semibold">{inDays(daysBetween(today, repot.dueOn))}</span>
              <span className="text-zinc-600"> · every {status.profile.repotEveryMonths} mo</span>
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-5">
        <WhyCard explanation={explanation} />
        {status.calibration !== 1 && (
          <p className="mt-2 text-sm text-zinc-600">
            Adjusted ×{status.calibration.toFixed(2)} from your care log: the model&apos;s{" "}
            {status.modelPrediction.earliestDays}–{status.modelPrediction.latestDays} days became{" "}
            {status.prediction.earliestDays}–{status.prediction.latestDays}.
          </p>
        )}
        <Link
          href={`/plants/${plant.id}/ask`}
          className="mt-3 flex h-12 items-center justify-center rounded-full border border-green-900 font-semibold text-green-900"
        >
          Ask about this plant
        </Link>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-bold">Log care</h2>
        <LogCareForm plantId={plant.id} today={today} arrivedOn={plant.arrivedOn} />
      </section>

      <section className="mt-6">
        <h2 className="mb-2 text-lg font-bold">Recent</h2>
        {events.length === 0 ? (
          <p className="text-zinc-600">Nothing logged yet.</p>
        ) : (
          <ul className="divide-y divide-zinc-200">
            {events.slice(0, 10).map((e) => (
              <li key={e.id} className="flex justify-between py-2">
                <span>
                  {EVENT_LABEL[e.kind as keyof typeof EVENT_LABEL]}
                  {e.actorRole === "sitter" && <span className="text-zinc-500"> · by your sitter</span>}
                </span>
                <span className="text-zinc-600">{e.on}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link
          href={`/plants/${plant.id}/edit`}
          className="flex h-12 items-center justify-center rounded-full border border-zinc-300 font-medium"
        >
          Edit plant
        </Link>
        <form action={removePlant}>
          <input type="hidden" name="plantId" value={plant.id} />
          <button className="h-12 w-full rounded-full border border-red-300 font-medium text-red-800">
            Delete plant
          </button>
        </form>
      </div>
    </>
  );
}

export default function PlantPage({ params }: PageProps<"/plants/[id]">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <Link href="/home" className="inline-flex h-11 items-center text-zinc-700">
        ← Your plants
      </Link>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <PlantDetails params={params} />
      </Suspense>
    </main>
  );
}
