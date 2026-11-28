import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.js"],
    // No pure module exists yet; unit tests arrive when index.html is split into modules.
    passWithNoTests: true,
  },
});
