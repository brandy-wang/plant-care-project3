import { z } from "zod";
import { isCalendarDate } from "./iso-date";
import { MAX_POT_DIAMETER_CM, MIN_POT_DIAMETER_CM } from "@/lib/model";
import { CARE_EVENT_KINDS, type CareEventKind } from "@/lib/schedule";

const fields = z.object({
  kind: z.enum(CARE_EVENT_KINDS, "Pick what you did"),
  on: z.string().refine(isCalendarDate, "Pick a date"),
  newPotDiameterCm: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.coerce
      .number()
      .min(MIN_POT_DIAMETER_CM, `At least ${MIN_POT_DIAMETER_CM} cm`)
      .max(MAX_POT_DIAMETER_CM, `At most ${MAX_POT_DIAMETER_CM} cm`)
      .optional(),
  ),
});

export type CareFormResult =
  | { ok: true; event: { kind: CareEventKind; on: string; newPotDiameterCm?: number } }
  | { ok: false; errors: Partial<Record<string, string>> };

/** Validate "log care" input on the server: the date must fall between the plant's arrival and today. */
export function parseCareForm(raw: Record<string, unknown>, ctx: { today: string; arrivedOn: string }): CareFormResult {
  const parsed = fields.safeParse(raw);
  if (!parsed.success) {
    const errors: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { ok: false, errors };
  }
  const { kind, on, newPotDiameterCm } = parsed.data;
  if (on > ctx.today) return { ok: false, errors: { on: "That date is in the future" } };
  if (on < ctx.arrivedOn) return { ok: false, errors: { on: "That's before the plant arrived" } };
  return { ok: true, event: { kind, on, newPotDiameterCm: kind === "repot" ? newPotDiameterCm : undefined } };
}
