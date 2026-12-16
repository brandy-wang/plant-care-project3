"use client";

import { useActionState, useState } from "react";
import { createInvite, type ShareFormState } from "./actions";

type PlantOption = { id: string; nickname: string; kind: string };

export function ShareForm({ plants, today }: { plants: PlantOption[]; today: string }) {
  const [state, formAction, pending] = useActionState<ShareFormState, FormData>(createInvite, { errors: {} });
  const [copied, setCopied] = useState(false);
  const link = state.token ? `${window.location.origin}/invite/${state.token}` : null;

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <form action={formAction} className="mt-5 space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Plants to share</legend>
        <div className="space-y-2">
          {plants.map((p) => (
            <label key={p.id} className="flex h-12 items-center gap-3 rounded-xl border border-zinc-300 px-4">
              <input type="checkbox" name="plantIds" value={p.id} className="size-5 accent-green-900" />
              <span>{p.nickname}</span>
              <span className="truncate text-sm text-zinc-500">· {p.kind}</span>
            </label>
          ))}
        </div>
        {state.errors.plantIds && <p className="mt-1 text-sm text-red-700">{state.errors.plantIds}</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="from" className="mb-1 block font-semibold">
            From
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={today}
            min={today}
            required
            className="h-12 w-full rounded-xl border border-zinc-300 px-3"
          />
          {state.errors.from && <p className="mt-1 text-sm text-red-700">{state.errors.from}</p>}
        </div>
        <div>
          <label htmlFor="until" className="mb-1 block font-semibold">
            Until
          </label>
          <input
            id="until"
            name="until"
            type="date"
            min={today}
            required
            className="h-12 w-full rounded-xl border border-zinc-300 px-3"
          />
          {state.errors.until && <p className="mt-1 text-sm text-red-700">{state.errors.until}</p>}
        </div>
      </div>

      {link ? (
        <section aria-live="polite" className="rounded-2xl bg-[#f4f7f4] p-4">
          <p className="font-semibold">Invite link</p>
          <p className="mt-2 font-mono text-sm break-all">{link}</p>
          <p className="mt-2 text-sm text-zinc-600">
            Shown only once. Works for one sitter until the end date. You can stop sharing any time.
          </p>
          <button
            type="button"
            onClick={copy}
            className="mt-3 h-12 w-full rounded-full bg-green-900 font-semibold text-white"
          >
            {copied ? "Copied" : "Copy invite link"}
          </button>
        </section>
      ) : (
        <button
          disabled={pending}
          className="h-12 w-full rounded-full bg-green-900 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create invite link"}
        </button>
      )}
    </form>
  );
}
