import Link from "next/link";
import { SAMPLE_PLANTS } from "@/lib/plants/sample-plants";

export default function Landing() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold leading-tight">Know when to water, and why.</h1>
      <p className="mt-3 text-zinc-600">
        Plantcast predicts watering from your room&apos;s light, humidity, pot and soil using published plant science.
        Every date comes as a range with its working shown, and adapts when you log that the soil was still wet.
      </p>
      <ul className="mt-6 space-y-2 text-zinc-700">
        <li>• Today&apos;s tasks for watering, fertilizing and repotting, done in one tap.</li>
        <li>• Light estimated from your window&apos;s direction and distance.</li>
        <li>• Share chosen plants with a plant sitter while you travel.</li>
      </ul>
      <h2 className="mt-10 text-sm font-semibold tracking-wide text-zinc-500 uppercase">See how it explains itself</h2>
      <ul className="mt-3 divide-y divide-zinc-200 rounded-2xl border border-zinc-200">
        {SAMPLE_PLANTS.map((p) => (
          <li key={p.id}>
            <Link
              href={`/examples/${p.id}`}
              className="flex min-h-11 items-center justify-between p-4 hover:bg-zinc-50"
            >
              <span className="font-medium">{p.name}</span>
              <span className="text-sm text-zinc-500">Why this range? →</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
