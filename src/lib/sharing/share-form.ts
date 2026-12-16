import { z } from "zod";
import { isCalendarDate } from "@/lib/plants/iso-date";

/** Longest share, counting both the first and last day. */
export const MAX_SHARE_DAYS = 60;

const DAY_MS = 86_400_000;

const fields = z.object({
  plantIds: z.preprocess(
    (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]),
    z.array(z.string()).min(1, "Pick at least one plant"),
  ),
  from: z.string("Pick a start date").refine(isCalendarDate, "Pick a start date"),
  until: z.string("Pick an end date").refine(isCalendarDate, "Pick an end date"),
});

type Field = "plantIds" | "from" | "until";

export type ShareFormResult =
  | { ok: true; share: { plantIds: string[]; startsOn: string; endsOn: string } }
  | { ok: false; errors: Partial<Record<Field, string>> };

const inclusiveDays = (from: string, until: string) => (Date.parse(until) - Date.parse(from)) / DAY_MS + 1;

/** Validate the owner's "share plants" form on the server. Plant ids must all be the owner's own. */
export function parseShareForm(
  raw: Record<string, unknown>,
  ctx: { today: string; ownedPlantIds: readonly string[] },
): ShareFormResult {
  const parsed = fields.safeParse(raw);
  if (!parsed.success) {
    const errors: Partial<Record<Field, string>> = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as Field] ??= issue.message;
    return { ok: false, errors };
  }
  const { from, until } = parsed.data;
  const plantIds = [...new Set(parsed.data.plantIds)];
  const owned = new Set(ctx.ownedPlantIds);
  if (!plantIds.every((id) => owned.has(id))) return { ok: false, errors: { plantIds: "Pick from your own plants" } };
  if (from < ctx.today) return { ok: false, errors: { from: "Start today or later" } };
  if (until < from) return { ok: false, errors: { until: "End on or after the start date" } };
  if (inclusiveDays(from, until) > MAX_SHARE_DAYS) {
    return { ok: false, errors: { until: `A share lasts at most ${MAX_SHARE_DAYS} days` } };
  }
  return { ok: true, share: { plantIds, startsOn: from, endsOn: until } };
}
