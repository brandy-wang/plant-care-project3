import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth/session";
import { getDb, getPlant } from "@/lib/db";
import { AskForm } from "./ask-form";

async function AskAboutPlant({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await requireUserId();
  const { id } = await params;
  const plant = await getPlant(await getDb(), ownerId, id);
  if (!plant) notFound();
  return (
    <>
      <Link href={`/plants/${plant.id}`} className="inline-flex h-11 items-center text-zinc-700">
        ← {plant.nickname}
      </Link>
      <h1 className="mt-2 mb-4 text-2xl font-bold">Ask about {plant.nickname}</h1>
      <AskForm plantId={plant.id} nickname={plant.nickname} />
    </>
  );
}

export default function AskPage({ params }: PageProps<"/plants/[id]/ask">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-2 pb-12">
      <Suspense fallback={<p className="mt-4 text-zinc-500">Loading…</p>}>
        <AskAboutPlant params={params} />
      </Suspense>
    </main>
  );
}
