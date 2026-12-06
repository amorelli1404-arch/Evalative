import { defineConfig } from "vitest/config";

// Pure-function unit tests only (lib/*.ts) -- no DOM, no React rendering,
// so the default "node" environment is all this project needs.
export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
