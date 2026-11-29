import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.js"],
    coverage: {
      provider: "v8",
      // Pure business logic; DOM modules are covered by the end-to-end tests.
      include: [
        "src/api.js",
        "src/cities.js",
        "src/itinerary.js",
        "src/journey.js",
        "src/modules.js",
        "src/share.js",
        "src/time.js",
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
