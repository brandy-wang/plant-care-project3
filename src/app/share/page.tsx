import Link from "next/link";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth/session";
import { CARE_CATEGORIES } from "@/lib/catalog/categories";
import { getSpecies } from "@/lib/catalog/species";
import { getDb, listOwnerShares, listPlants } from "@/lib/db";
import { todayIn } from "@/lib/plants/today";
import { shortDate } from "@/components/short-date";
import { stopSharing } from "./actions";
import { ShareForm } from "./share-form";

async function ShareContent() {
  const ownerId = await requireUserId();
  const db = await getDb();
  const today = todayIn();
  const [plants, shares] = await Promise.all([listPlants(db, ownerId), listOwnerShares(db, ownerId)]);
  const current = shares.filter((s) => s.endsOn >= today);

  if (plants.length === 0) {
    return <p className="mt-6 text-zinc-600">Add a plant first, then you can share it.</p>;
  }

  const options = plants.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    kind:
      (p.speciesId && getSpecies(p.speciesId)?.commonName) ||
      CARE_CATEGORIES[p.categoryId as keyof typeof CARE_CATEGORIES]?.shortLabel ||
      "",
  }));

  return (
    <>
      <ShareForm plants={options} today={today} />
      {current.length > 0 && (
        <section className="mt-8">
          <h2 className="font-semibold">Shared now</h2>
          <ul className="mt-2 divide-y divide-zinc-200">
            {current.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{s.plants.map((p) => p.nickname).join(", ")}</p>
                  <p className="text-sm text-zinc-600">
                    {shortDate(s.startsOn)} – {shortDate(s.endsOn)} ·{" "}
                    {s.sitterId ? "Sitter joined" : "Waiting for your sitter"}
                  </p>
                </div>
                <form action={stopSharing}>
                  <input type="hidden" name="shareId" value={s.id} />
                  <button className="h-11 rounded-full border border-zinc-300 px-4 font-medium">Stop sharing</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function SharePage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <Link href="/home" className="inline-flex h-11 items-center text-zinc-700">
        ← Your plants
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Share with a plant sitter</h1>
      <p className="mt-1 text-zinc-600">
        Your sitter only sees today&apos;s care tasks for the plants you pick, and can log what they did.
      </p>
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <ShareContent />
      </Suspense>
    </main>
  );
}
