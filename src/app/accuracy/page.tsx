import Link from "next/link";
import { Suspense } from "react";
import {
  accuracySummary,
  hasEnoughData,
  MIN_INTERVALS_FOR_SUMMARY,
  wateringIntervals,
  type AccuracyEvent,
  type WateringInterval,
} from "@/lib/accuracy";
import { requireUserId } from "@/lib/auth/session";
import { getDb, listCareEventsForOwner, listPlants } from "@/lib/db";

const FIXED_DAYS = 7;

const days = (n: number) => `${n.toFixed(1)} ${n === 1 ? "day" : "days"}`;

async function Accuracy() {
  const ownerId = await requireUserId();
  const db = await getDb();
  const [plants, events] = await Promise.all([listPlants(db, ownerId), listCareEventsForOwner(db, ownerId)]);

  // Intervals are per plant (a watering of one plant says nothing about another), then pooled.
  const rows: Array<WateringInterval & { plantId: string; nickname: string }> = plants.flatMap((plant) =>
    wateringIntervals(events.filter((e) => e.plantId === plant.id) as AccuracyEvent[]).map((i) => ({
      ...i,
      plantId: plant.id,
      nickname: plant.nickname,
    })),
  );
  const summary = accuracySummary(rows, { fixedScheduleDays: FIXED_DAYS });
  const scored = rows.filter((r) => r.predicted).sort((a, b) => b.toOn.localeCompare(a.toOn));

  if (!hasEnoughData(summary)) {
    const more = MIN_INTERVALS_FOR_SUMMARY - summary.intervals;
    return (
      <div className="rounded-2xl border border-zinc-200 p-4">
        <p className="font-semibold">Not enough waterings yet</p>
        <p className="mt-1 text-zinc-600">
          We score a prediction once you water again. Log {more} more {more === 1 ? "watering" : "waterings"} (after the
          first one on each plant) and this page fills in.
        </p>
      </div>
    );
  }

  const model = summary.modelMaeDays!;
  const fixed = summary.fixedMaeDays!;
  const max = Math.max(model, fixed, 0.1);
  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">Inside the predicted range</dt>
          <dd className="text-2xl font-bold">
            {summary.inRange} of {summary.intervals}
          </dd>
        </div>
        <div className="rounded-2xl border border-zinc-200 p-3">
          <dt className="text-sm text-zinc-600">Waterings compared</dt>
          <dd className="text-2xl font-bold">{summary.intervals}</dd>
        </div>
      </dl>

      <section className="mt-5 rounded-2xl border border-zinc-200 p-4">
        <h2 className="text-xs font-semibold tracking-wide text-zinc-600 uppercase">Average miss, in days</h2>
        {[
          { label: "Plantcast", value: model, color: "bg-green-800" },
          { label: `Every ${FIXED_DAYS} days`, value: fixed, color: "bg-zinc-400" },
        ].map((bar) => (
          <div key={bar.label} className="mt-3">
            <div className="flex justify-between text-sm">
              <span>{bar.label}</span>
              <span className="font-semibold">{days(bar.value)}</span>
            </div>
            <div className="mt-1 h-3 rounded-full bg-zinc-100">
              <div className={`h-3 rounded-full ${bar.color}`} style={{ width: `${(bar.value / max) * 100}%` }} />
            </div>
          </div>
        ))}
        <p className="mt-3 text-sm">
          {model < fixed
            ? "Plantcast was closer than the fixed schedule."
            : model > fixed
              ? "The fixed schedule was closer this time. Your care log keeps tuning the prediction."
              : "Plantcast and the fixed schedule were equally close."}
        </p>
      </section>

      <section className="mt-5">
        <h2 className="mb-2 text-lg font-bold">Each watering</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-600">
            <tr>
              <th className="py-2 font-medium">Plant</th>
              <th className="py-2 font-medium">Predicted</th>
              <th className="py-2 font-medium">Actual</th>
              <th className="py-2 font-medium">In range</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {scored.map((r) => {
              const inRange = r.actualDays >= r.predicted!.earliestDays && r.actualDays <= r.predicted!.latestDays;
              return (
                <tr key={`${r.plantId}-${r.toOn}`}>
                  <td className="py-2">{r.nickname}</td>
                  <td className="py-2">
                    {r.predicted!.earliestDays}–{r.predicted!.latestDays} days
                  </td>
                  <td className="py-2">{r.actualDays} days</td>
                  <td className={`py-2 font-medium ${inRange ? "text-green-800" : "text-red-700"}`}>
                    {inRange ? "Yes" : "No"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-zinc-600">
          A miss is how many days the real watering fell outside the predicted range (0 inside it). The fixed
          rule&apos;s miss is the distance from {FIXED_DAYS} days.
        </p>
      </section>
    </>
  );
}

export default function AccuracyPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <Link href="/home" className="inline-flex h-11 items-center text-zinc-700">
        ← Your plants
      </Link>
      <h1 className="mt-2 text-2xl font-bold">How accurate is it?</h1>
      <p className="mt-1 mb-5 text-zinc-600">
        Each time you water, we compare the model&apos;s predicted range (before your care log adjusts it) with how many
        days you actually waited, and with a fixed &ldquo;water every {FIXED_DAYS} days&rdquo; rule.
      </p>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Accuracy />
      </Suspense>
    </main>
  );
}
