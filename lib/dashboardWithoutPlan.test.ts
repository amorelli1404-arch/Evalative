import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/dashboard/PremiumDashboard", () => ({ default: ({ tier, hasEntrance }: { tier: string; hasEntrance?: boolean }) => `own ${tier}${hasEntrance ? " with entrance" : ""}` }));
vi.mock("../components/dashboard/SampleDashboard", () => ({ default: ({ plan, openingView }: { plan: string; openingView?: string }) => `sample ${plan} at ${openingView}` }));

async function whatOpens(): Promise<string> {
  const { default: DashboardWithoutPlan } = await import("../components/dashboard/DashboardWithoutPlan");
  return renderToString(createElement(DashboardWithoutPlan));
}

describe("what /dashboard opens for somebody logged in without a plan", () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllEnvs());

  it("opens their own dashboard once the site has an address for the account service", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.test");
    expect(await whatOpens()).toBe("own max with entrance");
  });

  it("opens the sample, on the page the homepage opens it on, while there is no address", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(await whatOpens()).toBe("sample Max at capital_decision");
  });
});
