import { describe, expect, it } from "vitest";
import { toPlantContext } from "./plant-context";
import { PLANT_TOOL_DECLARATIONS, runPlantTool } from "./plant-tools";

const context = toPlantContext({
  speciesCommonName: "Golden pothos",
  plant: { potDiameterCm: 15, soil: "standard", preference: "average" },
  env: { tempC: 22, rhPct: 50, dli: 5 },
  now: new Date("2026-12-14T12:00:00Z"),
  careEvents: [],
});

const pothosArgs = { potDiameterCm: 15, soil: "standard", preference: "average", tempC: 22, rhPct: 50, dli: 5 };

describe("plant tools — the pure model exposed to Gemini", () => {
  it("declares predict_watering and what_if with JSON-schema parameters", () => {
    expect(PLANT_TOOL_DECLARATIONS.map((t) => t.name)).toEqual(["predict_watering", "what_if"]);
    const predict = PLANT_TOOL_DECLARATIONS[0].parametersJsonSchema as { properties: Record<string, unknown> };
    expect(Object.keys(predict.properties).sort()).toEqual(
      ["dli", "potDiameterCm", "preference", "rhPct", "soil", "tempC"].sort(),
    );
    const whatIf = PLANT_TOOL_DECLARATIONS[1].parametersJsonSchema as { properties: Record<string, unknown> };
    expect(Object.keys(whatIf.properties).sort()).toEqual(["change", "value"]);
    for (const t of PLANT_TOOL_DECLARATIONS) {
      expect(t.description.length).toBeGreaterThan(20);
      expect(t.parametersJsonSchema).not.toHaveProperty("$schema");
    }
  });

  it("predict_watering returns the model's range and factors", () => {
    expect(runPlantTool("predict_watering", pothosArgs, context)).toEqual({ output: context.prediction });
  });

  it("predict_watering reports out-of-range inputs as an error instead of throwing", () => {
    const result = runPlantTool("predict_watering", { ...pothosArgs, potDiameterCm: 500 }, context);
    expect(result).toHaveProperty("error");
    expect((result as { error: string }).error).toMatch(/potDiameterCm/);
  });

  it("predict_watering rejects malformed args", () => {
    expect(runPlantTool("predict_watering", { ...pothosArgs, soil: "sand" }, context)).toHaveProperty("error");
    expect(runPlantTool("predict_watering", "not an object", context)).toHaveProperty("error");
  });

  it("what_if reruns the same plant with one changed input", () => {
    const result = runPlantTool("what_if", { change: "humidity", value: 30 }, context) as {
      output: {
        change: string;
        from: number;
        to: number;
        before: typeof context.prediction;
        after: typeof context.prediction;
      };
    };
    expect(result.output.change).toBe("humidity");
    expect(result.output.from).toBe(50);
    expect(result.output.to).toBe(30);
    expect(result.output.before).toEqual(context.prediction);
    expect(result.output.after.latestDays).toBeLessThan(context.prediction.latestDays);
  });

  it("what_if supports temp, dli and pot", () => {
    const after = (change: string, value: number) =>
      (runPlantTool("what_if", { change, value }, context) as { output: { after: { latestDays: number } } }).output
        .after.latestDays;
    expect(after("temp", 28)).toBeLessThan(context.prediction.latestDays);
    expect(after("dli", 15)).toBeLessThan(context.prediction.latestDays);
    expect(after("pot", 25)).toBeGreaterThan(context.prediction.latestDays);
  });

  it("what_if rejects unknown inputs and out-of-range values", () => {
    expect(runPlantTool("what_if", { change: "soil", value: 1 }, context)).toHaveProperty("error");
    expect(runPlantTool("what_if", { change: "humidity", value: 140 }, context)).toHaveProperty("error");
  });

  it("unknown tool names are an error, not a crash", () => {
    expect(runPlantTool("delete_plant", {}, context)).toEqual({ error: "Unknown tool: delete_plant" });
    expect(runPlantTool(undefined, {}, context)).toHaveProperty("error");
  });
});
