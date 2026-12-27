import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/dashboard/PremiumDashboard", () => ({ default: ({ hasEntrance }: { hasEntrance?: boolean }) => `own${hasEntrance ? " with entrance" : ""}` }));
vi.mock("../components/dashboard/SampleDashboard", () => ({ default: ({ openingView }: { openingView?: string }) => `sample at ${openingView ?? "the first page"}` }));

async function whatOpens(): Promise<string> {
  const { default: DashboardWithoutPlan } = await import("../components/dashboard/DashboardWithoutPlan");
  return renderToString(createElement(DashboardWithoutPlan));
}

describe("what /dashboard opens for somebody logged in without a plan", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllEnvs());

  it("opens their own dashboard once the site has an address for the account service", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test");
    expect(await whatOpens()).toBe("own with entrance");
  });

  it("opens the sample, on its first page, while there is no address", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(await whatOpens()).toBe("sample at the first page");
  });
});
