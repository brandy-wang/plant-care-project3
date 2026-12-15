import { z } from "zod";
import type { AiClient, AiContent, AiPart } from "./ai-client";
import { toGeminiJsonSchema } from "./json-schema";
import type { PlantContext } from "./plant-context";
import { PLANT_TOOL_DECLARATIONS, runPlantTool } from "./plant-tools";

export const MAX_QUESTION_CHARS = 300;
export const MAX_ANSWER_CHARS = 900;
/** Tool-calling rounds before the model must answer (design: docs/research/llm-sdk.md). */
export const MAX_TOOL_ROUNDS = 3;

export const QuestionSchema = z.string().trim().min(1).max(MAX_QUESTION_CHARS);

export const PlantAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(MAX_ANSWER_CHARS),
  numbersUsed: z
    .array(z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(80) }))
    .max(12),
});
export type PlantAnswer = z.infer<typeof PlantAnswerSchema>;

const ANSWER_JSON_SCHEMA = toGeminiJsonSchema(PlantAnswerSchema);

export const SYSTEM_INSTRUCTION = [
  "You explain a houseplant watering prediction to its owner.",
  "Answer only from the plant data you are given and from tool results. Use the tools to check what-if questions.",
  "Never invent care dates, numbers, species facts or schedules; the prediction is a range of days, not a date.",
  "If the data and tools cannot answer the question, say you are not sure and suggest checking the soil by hand.",
  "Use plain language, no jargon without a short explanation, at most 120 words.",
  'Reply with JSON only: {"answer": string, "numbersUsed": [{"label": string, "value": string}]}, listing every number you quoted with its unit.',
].join("\n");

/** Gemini returned something we can't use (bad JSON, failed zod, or kept calling tools). */
export class AiOutputError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AiOutputError";
  }
}

function parseAnswer(text: string | undefined): PlantAnswer {
  let json: unknown;
  try {
    json = JSON.parse(text ?? "");
  } catch (cause) {
    throw new AiOutputError("Gemini did not return JSON", { cause });
  }
  const result = PlantAnswerSchema.safeParse(json);
  if (!result.success) throw new AiOutputError("Gemini JSON failed validation", { cause: result.error });
  return result.data;
}

type AskPlantArgs = {
  question: string;
  context: PlantContext;
  client: AiClient;
  /** Cancels the in-flight request; explainOrFallback passes its timeout signal. */
  signal?: AbortSignal;
};

/** Ask Gemini about one plant, letting it call the pure model as tools. Throws on any failure. */
export async function askPlant({
  question,
  context,
  client,
  signal = new AbortController().signal,
}: AskPlantArgs): Promise<PlantAnswer> {
  const q = QuestionSchema.parse(question);
  const contents: AiContent[] = [
    {
      role: "user",
      parts: [{ text: `Plant data (JSON):\n${JSON.stringify(context)}\n\nQuestion: ${q}\n` }],
    },
  ];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const allowToolCalls = round < MAX_TOOL_ROUNDS;
    const response = await client.generate({
      systemInstruction: SYSTEM_INSTRUCTION,
      contents,
      tools: [...PLANT_TOOL_DECLARATIONS],
      allowToolCalls,
      responseJsonSchema: ANSWER_JSON_SCHEMA,
      signal,
    });

    if (response.functionCalls.length === 0) return parseAnswer(response.text);
    if (!allowToolCalls) throw new AiOutputError(`Gemini still calling tools after ${MAX_TOOL_ROUNDS} rounds`);

    const replies: AiPart[] = response.functionCalls.map((call) => ({
      functionResponse: { id: call.id, name: call.name, response: runPlantTool(call.name, call.args, context) },
    }));
    contents.push(
      response.content ?? { role: "model", parts: response.functionCalls.map((c) => ({ functionCall: c })) },
      { role: "user", parts: replies },
    );
  }
  // Unreachable: the last round either returns or throws.
  throw new AiOutputError("Tool loop ended without an answer");
}
