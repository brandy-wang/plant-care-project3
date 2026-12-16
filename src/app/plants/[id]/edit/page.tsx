import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth/session";
import { getDb, getPlant } from "@/lib/db";
import { todayIn } from "@/lib/plants/today";
import { AddPlantForm } from "../../new/add-plant-form";
import { editPlant } from "../actions";

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await requireUserId();
  const { id } = await params;
  const plant = await getPlant(await getDb(), ownerId, id);
  if (!plant) notFound();
  return (
    <AddPlantForm
      today={todayIn()}
      initial={{ ...plant, plantId: plant.id }}
      action={editPlant}
      submitLabel="Save changes"
    />
  );
}

export default function EditPlantPage({ params }: PageProps<"/plants/[id]/edit">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <h1 className="mb-6 text-2xl font-bold">Edit plant</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <EditForm params={params} />
      </Suspense>
    </main>
  );
}
