"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { CARE_CATEGORIES, CARE_CATEGORY_IDS } from "@/lib/catalog/categories";
import { getSpecies, SPECIES } from "@/lib/catalog/species";
import { SOIL_TYPES } from "@/lib/model";
import {
  DEFAULT_LATITUDE_DEG,
  WINDOW_DIRECTIONS,
  WINDOW_DISTANCES,
  WINDOW_DISTANCE_LABELS,
} from "@/lib/model/window-light";
import { OTHER_SPECIES } from "@/lib/plants/plant-form";
import { predictForPlant } from "@/lib/plants/plant-model";
import { addPlant, type AddPlantState } from "./actions";

const SOIL_LABELS: Record<(typeof SOIL_TYPES)[number], string> = {
  peat: "Peat-based (holds water)",
  standard: "Standard mix",
  chunky: "Chunky / aroid mix",
  cactus: "Cactus & succulent mix",
};

const inputClass = "h-12 w-full rounded-xl border border-zinc-300 bg-white px-3 text-base";
const choiceClass =
  "flex h-12 items-center justify-center rounded-xl border text-sm font-medium has-[:checked]:border-green-900 has-[:checked]:bg-green-50 has-[:checked]:text-green-900 border-zinc-300";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-sm text-red-700">{message}</p> : null;
}

export type PlantFormInitial = {
  plantId: string;
  speciesId: string | null;
  categoryId: string;
  nickname: string;
  windowDirection: string | null;
  windowDistance: string | null;
  luxReading: number | null;
  potDiameterCm: number;
  soil: string;
  arrivedOn: string;
};

type PlantFormProps = {
  today: string;
  /** Editing an existing plant: its current values; the action receives `plantId` as a hidden field. */
  initial?: PlantFormInitial;
  action?: (prev: AddPlantState, formData: FormData) => Promise<AddPlantState>;
  submitLabel?: string;
};

export function AddPlantForm({ today, initial, action = addPlant, submitLabel = "Add plant" }: PlantFormProps) {
  const [state, formAction, pending] = useActionState<AddPlantState, FormData>(action, { errors: {} });
  const [speciesId, setSpeciesId] = useState(initial ? (initial.speciesId ?? OTHER_SPECIES) : "golden-pothos");
  const [categoryId, setCategoryId] = useState(initial?.speciesId ? "" : (initial?.categoryId ?? ""));
  const [direction, setDirection] = useState(initial?.windowDirection ?? "E");
  const [distance, setDistance] = useState(initial?.windowDistance ?? "near");
  const [lux, setLux] = useState(initial?.luxReading == null ? "" : String(initial.luxReading));
  const [pot, setPot] = useState(String(initial?.potDiameterCm ?? 15));
  const [soil, setSoil] = useState(initial?.soil ?? "standard");
  const [showLux, setShowLux] = useState(initial?.luxReading != null);
  const species = speciesId === OTHER_SPECIES ? undefined : getSpecies(speciesId);
  const effectiveCategory = species?.categoryId ?? (categoryId || undefined);

  const preview = useMemo(() => {
    const potCm = Number(pot);
    const luxReading = lux.trim() === "" ? null : Number(lux);
    if (!effectiveCategory || !(potCm >= 5 && potCm <= 60)) return null;
    if (luxReading !== null && !(luxReading >= 0 && luxReading <= 200_000)) return null;
    try {
      return predictForPlant(
        {
          speciesId: species?.id ?? null,
          categoryId: effectiveCategory,
          windowDirection: direction,
          windowDistance: distance,
          luxReading,
          potDiameterCm: potCm,
          soil,
          tempC: 21,
          rhPct: 45,
          latitudeDeg: DEFAULT_LATITUDE_DEG,
        },
        today,
      );
    } catch {
      return null;
    }
  }, [species, effectiveCategory, direction, distance, lux, pot, soil, today]);

  const e = state.errors;
  return (
    <form action={formAction} className="space-y-6">
      {initial && <input type="hidden" name="plantId" value={initial.plantId} />}
      <div>
        <label htmlFor="speciesId" className="mb-1 block font-semibold">
          Species
        </label>
        <select
          id="speciesId"
          name="speciesId"
          value={speciesId}
          onChange={(ev) => {
            setSpeciesId(ev.target.value);
            const next = getSpecies(ev.target.value);
            if (next) setSoil(next.override?.soil ?? CARE_CATEGORIES[next.categoryId].defaultSoil);
          }}
          className={inputClass}
        >
          {[...SPECIES]
            .sort((a, b) => a.commonName.localeCompare(b.commonName))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.commonName}
              </option>
            ))}
          <option value={OTHER_SPECIES}>Other (not listed)</option>
        </select>
        {species ? (
          <p className="mt-1 text-sm text-zinc-600">
            Care category: <strong>{CARE_CATEGORIES[species.categoryId].label}</strong> · <i>{species.botanicalName}</i>
          </p>
        ) : (
          <div className="mt-3">
            <label htmlFor="categoryId" className="mb-1 block text-sm font-medium">
              Which is it most like?
            </label>
            <select
              id="categoryId"
              name="categoryId"
              value={categoryId}
              onChange={(ev) => setCategoryId(ev.target.value)}
              className={inputClass}
            >
              <option value="">Pick a care category</option>
              {CARE_CATEGORY_IDS.map((id) => (
                <option key={id} value={id}>
                  {CARE_CATEGORIES[id].label}
                </option>
              ))}
            </select>
          </div>
        )}
        <FieldError message={e.speciesId ?? e.categoryId} />
      </div>

      <div>
        <label htmlFor="nickname" className="mb-1 block font-semibold">
          Nickname <span className="font-normal text-zinc-500">(optional)</span>
        </label>
        <input
          id="nickname"
          name="nickname"
          maxLength={40}
          defaultValue={initial?.nickname}
          placeholder={species?.commonName ?? "My plant"}
          className={inputClass}
        />
        <FieldError message={e.nickname} />
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">Which way does the window face?</legend>
        <div className="grid grid-cols-4 gap-2">
          {WINDOW_DIRECTIONS.map((d) => (
            <label key={d} className={choiceClass}>
              <input
                type="radio"
                name="windowDirection"
                value={d}
                checked={direction === d}
                onChange={() => setDirection(d)}
                className="sr-only"
              />
              {d}
            </label>
          ))}
        </div>
        <FieldError message={e.windowDirection} />
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">How far from the window?</legend>
        <div className="grid grid-cols-2 gap-2">
          {WINDOW_DISTANCES.map((d) => (
            <label key={d} className={choiceClass}>
              <input
                type="radio"
                name="windowDistance"
                value={d}
                checked={distance === d}
                onChange={() => setDistance(d)}
                className="sr-only"
              />
              {WINDOW_DISTANCE_LABELS[d]}
            </label>
          ))}
        </div>
        <FieldError message={e.windowDistance} />
        {showLux ? (
          <div className="mt-3">
            <label htmlFor="luxReading" className="mb-1 block text-sm font-medium">
              Phone light reading (lux), around midday at leaf height
            </label>
            <input
              id="luxReading"
              name="luxReading"
              inputMode="numeric"
              value={lux}
              onChange={(ev) => setLux(ev.target.value)}
              className={inputClass}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowLux(true)}
            className="mt-2 h-12 w-full rounded-xl border border-dashed border-zinc-400 text-sm text-zinc-700"
          >
            Or measure light with your phone (lux)
          </button>
        )}
        <FieldError message={e.luxReading} />
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="potDiameterCm" className="mb-1 block font-semibold">
            Pot size (cm)
          </label>
          <input
            id="potDiameterCm"
            name="potDiameterCm"
            inputMode="decimal"
            value={pot}
            onChange={(ev) => setPot(ev.target.value)}
            className={inputClass}
          />
          <FieldError message={e.potDiameterCm} />
        </div>
        <div>
          <label htmlFor="soil" className="mb-1 block font-semibold">
            Soil
          </label>
          <select id="soil" name="soil" value={soil} onChange={(ev) => setSoil(ev.target.value)} className={inputClass}>
            {SOIL_TYPES.map((s) => (
              <option key={s} value={s}>
                {SOIL_LABELS[s]}
              </option>
            ))}
          </select>
          <FieldError message={e.soil} />
        </div>
      </div>

      <div>
        <label htmlFor="arrivedOn" className="mb-1 block font-semibold">
          Arrived
        </label>
        <input
          id="arrivedOn"
          name="arrivedOn"
          type="date"
          defaultValue={initial?.arrivedOn ?? today}
          max={today}
          className={inputClass}
        />
        <FieldError message={e.arrivedOn} />
      </div>

      <section aria-live="polite" className="rounded-2xl bg-[#f4f7f4] p-4">
        <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Preview</p>
        {preview ? (
          <>
            <p className="mt-1 text-xl font-bold">
              {preview.prediction.capped
                ? "Check the soil by hand"
                : `Water in ${preview.prediction.earliestDays}–${preview.prediction.latestDays} days`}
            </p>
            <p className="mt-1 text-sm text-zinc-600">
              Light DLI about {preview.light.dli.toFixed(1)}, could be {preview.light.low.toFixed(1)}–
              {preview.light.high.toFixed(1)} · Fertilize every {preview.profile.fertilizeEveryWeeks} weeks · Repot
              every {preview.profile.repotEveryMonths / 12} years
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-zinc-600">Pick a category and a pot size to see the watering range.</p>
        )}
      </section>

      <div className="flex gap-3">
        <Link
          href="/home"
          className="flex h-13 flex-1 items-center justify-center rounded-full border border-zinc-300 font-medium"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="h-13 flex-[2] rounded-full bg-green-900 font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
