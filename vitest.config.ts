import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/lib/**"],
      reporter: ["text", "html", "json-summary"],
      // CI gate (#22): `npm run coverage` fails if src/lib/** drops below 70 %.
      thresholds: { lines: 70, statements: 70, functions: 70, branches: 70 },
    },
  },
});
