import { Suspense } from "react";
import { requireUserId } from "@/lib/auth/session";
import { todayIn } from "@/lib/plants/today";
import { AddPlantForm } from "./add-plant-form";

async function Form() {
  await requireUserId();
  return <AddPlantForm today={todayIn()} />;
}

export default function NewPlantPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <h1 className="mb-6 text-2xl font-bold">Add a plant</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <Form />
      </Suspense>
    </main>
  );
}
