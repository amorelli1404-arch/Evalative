import { defineConfig, devices } from "@playwright/test";

/**
 * playwright.config.ts — homepage v2 end-to-end checks (build-spec §7.6).
 *
 * Projects: chromium-desktop 1440×900, chromium-mobile 390×844 (isMobile),
 * webkit-desktop 1440×900, webkit-mobile (iPhone 15 descriptor).
 *
 * The web server is a production build (`next build` + `next start`). An
 * already running server on the same port is reused, so a local run can be
 *   npm run build && npx next start -p 3100 &   # then
 *   npm run test:e2e
 * Every test aborts requests to Clerk hosts (see e2e/fixtures.ts): local
 * builds carry a dummy publishable key and must never call Clerk.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/warm-images.ts",
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "chromium-mobile",
      use: {
        ...devices["Pixel 7"],
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: "webkit-desktop",
      use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "webkit-mobile",
      use: { ...devices["iPhone 15"] },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: baseURL,
    // Built with an address for the account service, where nothing listens: e2e/service.ts answers in its place.
    // The public samples must not depend on it. lib/publicWording.test.ts covers a site built without one.
    env: { NEXT_PUBLIC_API_BASE_URL: "http://localhost:9" },
    reuseExistingServer: true,
    timeout: 600_000,
  },
});
