export const MAX_SHARE_DAYS = 60;

export type ShareFormResult =
  | { ok: true; share: { plantIds: string[]; startsOn: string; endsOn: string } }
  | { ok: false; errors: Partial<Record<"plantIds" | "from" | "until", string>> };

export function parseShareForm(
  _raw: Record<string, unknown>,
  _ctx: { today: string; ownedPlantIds: readonly string[] },
): ShareFormResult {
  throw new Error("not implemented");
}
