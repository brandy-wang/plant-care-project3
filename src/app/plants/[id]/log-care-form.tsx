"use client";

import { useActionState, useState } from "react";
import { logCare, type FormState } from "./actions";

const KINDS = [
  { kind: "water", label: "Watered" },
  { kind: "soil_wet", label: "Soil still wet" },
  { kind: "fertilize", label: "Fertilized" },
  { kind: "repot", label: "Repotted" },
] as const;

export function LogCareForm({ plantId, today, arrivedOn }: { plantId: string; today: string; arrivedOn: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(logCare, { errors: {} });
  const [kind, setKind] = useState<(typeof KINDS)[number]["kind"]>("water");
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="plantId" value={plantId} />
      <fieldset>
        <legend className="sr-only">What did you do?</legend>
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((k) => (
            <label
              key={k.kind}
              className="flex h-12 items-center justify-center rounded-full border border-zinc-300 font-medium has-[:checked]:border-green-900 has-[:checked]:bg-green-900 has-[:checked]:text-white"
            >
              <input
                type="radio"
                name="kind"
                value={k.kind}
                checked={kind === k.kind}
                onChange={() => setKind(k.kind)}
                className="sr-only"
              />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === "repot" && (
        <div>
          <label htmlFor="newPotDiameterCm" className="mb-1 block text-sm font-medium">
            New pot size (cm) <span className="font-normal text-zinc-500">(optional, changes the prediction)</span>
          </label>
          <input
            id="newPotDiameterCm"
            name="newPotDiameterCm"
            inputMode="decimal"
            className="h-12 w-full rounded-xl border border-zinc-300 px-3"
          />
          {state.errors.newPotDiameterCm && (
            <p className="mt-1 text-sm text-red-700">{state.errors.newPotDiameterCm}</p>
          )}
        </div>
      )}
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <label htmlFor="on" className="mb-1 block text-sm font-medium">
            When
          </label>
          <input
            id="on"
            name="on"
            type="date"
            defaultValue={today}
            min={arrivedOn}
            max={today}
            className="h-12 w-full rounded-xl border border-zinc-300 px-3"
          />
        </div>
        <button
          disabled={pending}
          className="h-12 flex-1 rounded-full bg-green-900 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      {(state.errors.on || state.errors.kind || state.errors.form) && (
        <p className="text-sm text-red-700">{state.errors.on ?? state.errors.kind ?? state.errors.form}</p>
      )}
      <p aria-live="polite" className="text-sm text-green-800">
        {state.saved ? "Saved. The prediction is updated." : ""}
      </p>
    </form>
  );
}
