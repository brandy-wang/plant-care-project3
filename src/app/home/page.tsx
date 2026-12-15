import { Suspense } from "react";
import { requireUserId } from "@/lib/auth/session";
import { getDb, listPlants } from "@/lib/db";

async function OwnerHome() {
  const userId = await requireUserId();
  const plants = await listPlants(await getDb(), userId);
  return (
    <p className="mt-2 text-zinc-600">
      {plants.length === 0 ? "No plants yet." : `${plants.length} plant${plants.length === 1 ? "" : "s"}.`}
    </p>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-bold">Your plants</h1>
      <Suspense fallback={<p className="mt-2 text-zinc-500">Loading…</p>}>
        <OwnerHome />
      </Suspense>
    </main>
  );
}
