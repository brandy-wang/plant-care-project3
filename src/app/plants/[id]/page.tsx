import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WhyCard } from "@/components/why-card";
import { explainWatering } from "@/lib/explain/explain-watering";
import { predictWatering } from "@/lib/model";
import { getSamplePlant, SAMPLE_PLANTS } from "@/lib/plants/sample-plants";

// Cache Components requires at least one param (docs: migrating-to-cache-components).
export function generateStaticParams() {
  return SAMPLE_PLANTS.map((p) => ({ id: p.id }));
}

type Params = PageProps<"/plants/[id]">["params"];

// The back link is the static shell; everything that reads `params` streams inside <Suspense>, so
// navigation stays instant (docs: guides/instant-navigation; error "instant-shell-url-data").
export default function PlantPage({ params }: PageProps<"/plants/[id]">) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← All plants
      </Link>
      <Suspense fallback={<PlantDetailsFallback />}>
        <PlantDetails params={params} />
      </Suspense>
    </main>
  );
}

async function PlantDetails({ params }: { params: Params }) {
  const { id } = await params;
  const sample = getSamplePlant(id);
  if (!sample) notFound();

  const explanation = explainWatering(sample.plant, predictWatering(sample.plant, sample.env));

  return (
    <>
      <h1 className="mt-4 text-2xl font-semibold">{sample.name}</h1>
      <p className="mb-6 text-zinc-500">
        {sample.room} · {sample.env.tempC} °C, {sample.env.rhPct}% RH
      </p>
      <WhyCard explanation={explanation} />
    </>
  );
}

/** Placeholder only: no numbers, because a number must never appear without its "why". */
function PlantDetailsFallback() {
  return (
    <div aria-busy="true" aria-label="Loading plant">
      <div className="mt-4 h-8 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-2 mb-6 h-5 w-72 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 dark:border-zinc-800" />
    </div>
  );
}
