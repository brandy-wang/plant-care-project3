import { explainWatering } from "@/lib/explain/explain-watering";
import { predictWatering } from "@/lib/model";
import type { AiClient } from "./ai-client";
import { AiOutputError, askPlant, QuestionSchema, type PlantAnswer } from "./explainer";
import type { PlantContext } from "./plant-context";

/** Give Gemini this long for the whole tool loop, then answer with the built-in explanation. */
export const ASK_TIMEOUT_MS = 20_000;

export type FallbackReason = "no-key" | "invalid-question" | "timeout" | "rate-limited" | "invalid-output" | "error";

export type ExplainResult =
  ({ source: "gemini" } & PlantAnswer) | ({ source: "built-in"; fallbackReason: FallbackReason } & PlantAnswer);

type ExplainArgs = {
  question: string;
  context: PlantContext;
  /** `null` when there is no GEMINI_API_KEY. */
  client: AiClient | null;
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

/** Answer with Gemini when possible, otherwise with the built-in explanation. Never throws. */
export async function explainOrFallback({
  question,
  context,
  client,
  timeoutMs = ASK_TIMEOUT_MS,
}: ExplainArgs): Promise<ExplainResult> {
  const fallback = (fallbackReason: FallbackReason): ExplainResult => {
    // A09: log the reason only — no question, no plant data, no upstream error text.
    if (fallbackReason !== "no-key") console.warn(`[ai] answered with built-in explanation: ${fallbackReason}`);
    return { source: "built-in", fallbackReason, ...builtInAnswer(context) };
  };

  if (!client) return fallback("no-key");
  if (!QuestionSchema.safeParse(question).success) return fallback("invalid-question");
  try {
    return { source: "gemini", ...(await askWithTimeout(question, context, client, timeoutMs)) };
  } catch (err) {
    return fallback(classify(err));
  }
}
