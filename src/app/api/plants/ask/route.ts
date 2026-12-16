import { z } from "zod";
import { explainOrFallback, type Provider } from "@/lib/ai/explain-or-fallback";
import { QuestionSchema } from "@/lib/ai/explainer";
import { createGeminiClient } from "@/lib/ai/gemini-client";
import { createOpenRouterClient } from "@/lib/ai/openrouter-client";
import { createRateLimiter } from "@/lib/ai/rate-limit";
import { currentUserId } from "@/lib/auth/session";
import { getDb, getPlant, listCareEvents } from "@/lib/db";
import { askContextFor } from "@/lib/plants/ask-context";
import type { StoredCareEvent } from "@/lib/plants/plant-status";

// Room for the 30 s AI timeout (ASK_TIMEOUT_MS, both providers together) plus the database reads, so Vercel never cuts the
// function off before the built-in fallback can answer.
export const maxDuration = 45;

// The client names one of its plants; it never sends context (that would let it inject arbitrary "plant data").
const AskBody = z.strictObject({
  question: QuestionSchema,
  plantId: z.uuid(),
});

// Protects the shared free-tier quotas (Gemini, OpenRouter): 5 questions per minute per user (per server instance).
const limiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Sign in to ask about your plants." }, { status: 401 });

  const parsed = AskBody.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const verdict = limiter.check(userId);
  if (!verdict.allowed) {
    return Response.json(
      { error: "Too many questions. Try again in a minute." },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfterSec) } },
    );
  }

  // Ownership check: getPlant is scoped to the signed-in user (OWASP A01).
  const db = await getDb();
  const plant = await getPlant(db, userId, parsed.data.plantId);
  if (!plant) return Response.json({ error: "Plant not found." }, { status: 404 });
  const events = ((await listCareEvents(db, userId, plant.id, 50)) ?? []) as StoredCareEvent[];

  const context = askContextFor(plant, events, new Date());
  // Server-only keys, both optional: OpenRouter first, Gemini when OpenRouter fails (Gemini's free tier is
  // often overloaded), and with neither key the built-in explanation.
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const primary: Provider | null = openRouterKey
    ? { source: "openrouter", client: createOpenRouterClient(openRouterKey, process.env.OPENROUTER_MODEL || undefined) }
    : null;
  const geminiKey = process.env.GEMINI_API_KEY;
  const backup: Provider | null = geminiKey ? { source: "gemini", client: createGeminiClient(geminiKey) } : null;

  return Response.json(await explainOrFallback({ question: parsed.data.question, context, primary, backup }));
}
