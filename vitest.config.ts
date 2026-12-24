import { defineConfig } from "vitest/config";

// Tests of functions, and of what a component gives on the server (lib/*.ts):
// no DOM, so the default "node" environment is all this project needs.
export default defineConfig({
  // The same JSX as Next.js uses: components don't import React themselves.
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
