import { z } from "zod";
import { explainOrFallback } from "@/lib/ai/explain-or-fallback";
import { QuestionSchema } from "@/lib/ai/explainer";
import { createGeminiClient } from "@/lib/ai/gemini-client";
import { toPlantContext } from "@/lib/ai/plant-context";
import { clientIp, createRateLimiter } from "@/lib/ai/rate-limit";
import { getSamplePlant } from "@/lib/plants/sample-plants";

// The client names a plant; it never sends context (that would let it inject arbitrary "plant data").
// TODO(#31): the real version takes the owner's plant id and scopes the lookup with `requireUserId`;
// it lands with the plant-info page. Until then only the sample plants can be asked about.
const AskBody = z.strictObject({
  question: QuestionSchema,
  sample: z.enum(["pothos", "calathea", "snake-plant"]),
});

// Protects the shared free-tier Gemini quota: 5 questions per minute per IP (per server instance).
const limiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

export async function POST(request: Request) {
  const verdict = limiter.check(clientIp(request.headers));
  if (!verdict.allowed) {
    return Response.json(
      { error: "Too many questions. Try again in a minute." },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSec) } },
    );
  }

  const parsed = AskBody.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const sample = getSamplePlant(parsed.data.sample);
  if (!sample) return Response.json({ error: "Invalid request." }, { status: 400 });

  const context = toPlantContext({
    speciesCommonName: sample.name,
    plant: sample.plant,
    env: sample.env,
    now: new Date(),
    careEvents: [], // sample plants have no care log yet
  });
  // Server-only key: no key means the built-in explanation (the feature is optional).
  const apiKey = process.env.GEMINI_API_KEY;
  const client = apiKey ? createGeminiClient(apiKey) : null;

  return Response.json(await explainOrFallback({ question: parsed.data.question, context, client }));
}
