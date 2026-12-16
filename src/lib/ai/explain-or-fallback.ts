import { explainWatering } from "@/lib/explain/explain-watering";
import { predictWatering } from "@/lib/model";
import type { AiClient } from "./ai-client";
import { AiOutputError, askPlant, QuestionSchema, type PlantAnswer } from "./explainer";
import type { PlantContext } from "./plant-context";

/** The whole answer, every provider included, gets this long; then the built-in explanation answers. */
export const ASK_TIMEOUT_MS = 30_000;
/** With a backup configured, the primary gets at most this much of it; the backup gets whatever is left. */
export const PRIMARY_SHARE_MS = 20_000;

export type FallbackReason = "no-key" | "invalid-question" | "timeout" | "rate-limited" | "invalid-output" | "error";

export type AiSource = "gemini" | "openrouter";

/** An AI client plus the name shown with its answers. */
export type Provider = { source: AiSource; client: AiClient };

export type ExplainResult =
  ({ source: AiSource } & PlantAnswer) | ({ source: "built-in"; fallbackReason: FallbackReason } & PlantAnswer);

type ExplainArgs = {
  question: string;
  context: PlantContext;
  /** Asked first; `null` when its key isn't set. */
  primary: Provider | null;
  /** Asked when the primary fails or is missing; `null`/absent when its key isn't set. */
  backup?: Provider | null;
  timeoutMs?: number;
};

class AskTimeoutError extends Error {}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The deterministic explanation (src/lib/explain/) in the same shape as a Gemini answer. */
export function builtInAnswer(context: PlantContext): PlantAnswer {
  const plant = {
    potDiameterCm: context.pot.diameterCm,
    soil: context.pot.soil,
    preference: context.wateringPreference,
  };
  const env = { tempC: context.environment.tempC, rhPct: context.environment.rhPct, dli: context.light.dli };
  const prediction = predictWatering(plant, env);
  const { headline, reasons } = explainWatering(plant, prediction);
  return {
    answer: [`${headline}.`, ...reasons.map((r) => r.sentence)].join(" "),
    numbersUsed: [
      { label: "Watering range", value: `${prediction.earliestDays}–${prediction.latestDays} days` },
      ...reasons.map((r) => ({ label: capitalize(r.factor), value: r.value })),
    ],
  };
}

function classify(err: unknown): FallbackReason {
  if (err instanceof AskTimeoutError) return "timeout";
  if (err instanceof AiOutputError) return "invalid-output";
  if (typeof err === "object" && err !== null && (err as { status?: unknown }).status === 429) return "rate-limited";
  return "error";
}

async function askWithTimeout(question: string, context: PlantContext, client: AiClient, timeoutMs: number) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new AskTimeoutError());
    }, timeoutMs);
  });
  try {
    // Promise.race as well as the signal: a client that ignores the signal still can't hang the request.
    return await Promise.race([askPlant({ question, context, client, signal: controller.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Answer with the primary when possible, else with the backup, else with the built-in explanation.
 * Never throws, and never takes longer than `timeoutMs` in all.
 */
export async function explainOrFallback({
  question,
  context,
  primary,
  backup = null,
  timeoutMs = ASK_TIMEOUT_MS,
}: ExplainArgs): Promise<ExplainResult> {
  const fallback = (fallbackReason: FallbackReason): ExplainResult => {
    // A09: log the reason only — no question, no plant data, no upstream error text.
    if (fallbackReason !== "no-key") console.warn(`[ai] answered with built-in explanation: ${fallbackReason}`);
    return { source: "built-in", fallbackReason, ...builtInAnswer(context) };
  };

  if (!primary && !backup) return fallback("no-key");
  if (!QuestionSchema.safeParse(question).success) return fallback("invalid-question");

  const deadline = Date.now() + timeoutMs;
  let reason: FallbackReason = "no-key";
  if (primary) {
    const budget = backup ? Math.min(PRIMARY_SHARE_MS, timeoutMs) : timeoutMs;
    try {
      return { source: primary.source, ...(await askWithTimeout(question, context, primary.client, budget)) };
    } catch (err) {
      reason = classify(err);
      if (backup) console.warn(`[ai] ${primary.source} failed (${reason}); asking the backup`);
    }
  }
  const remaining = deadline - Date.now();
  if (backup && remaining > 0) {
    try {
      return { source: backup.source, ...(await askWithTimeout(question, context, backup.client, remaining)) };
    } catch (err) {
      reason = classify(err);
    }
  }
  return fallback(reason);
}
