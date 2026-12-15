import { z } from "zod";

/** JSON Schema for a zod schema, as Gemini's `parametersJsonSchema` / `responseJsonSchema` expect (no `$schema`). */
export function toGeminiJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const jsonSchema: Record<string, unknown> = { ...z.toJSONSchema(schema) };
  delete jsonSchema.$schema;
  return jsonSchema;
}
