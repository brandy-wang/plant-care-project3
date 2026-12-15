"use client";

import { removePlant } from "./actions";

/** Delete removes the plant and its whole care log, so it asks first. */
export function DeletePlantButton({ plantId, nickname }: { plantId: string; nickname: string }) {
  return (
    <form
      action={removePlant}
      onSubmit={(e) => {
        if (!window.confirm(`Delete ${nickname} and its care log? This can't be undone.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="plantId" value={plantId} />
      <button className="h-12 w-full rounded-full border border-red-300 font-medium text-red-800">Delete plant</button>
    </form>
  );
}
